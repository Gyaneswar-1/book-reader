import ePub from 'epubjs';
import type { Book, ChapterContent, FontScale } from '../types/book';
import { paginateChaptersWithToc } from './pagination';
import { extractPaletteFromImage, loadImageCorsSafe } from './textures';

export interface ParsedEpubResult {
  book: Omit<Book, 'shelfIndex' | 'slotPosition'>;
  chapterCount: number;
  pageCount: number;
}

const FALLBACK_SPINES = [
  '#415466',
  '#4e6353',
  '#9e4c38',
  '#68353f',
  '#2d3033',
  '#8c6d4d',
  '#5d516c',
];

function serializeInlineFormatting(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent || '').replace(/\s+/g, ' ');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return '';

  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();
  if (tag === 'script' || tag === 'style' || tag === 'nav' || tag === 'svg') {
    return '';
  }
  if (tag === 'br') return ' ';
  if (tag === 'img') {
    const alt = el.getAttribute('alt')?.trim();
    return alt ? `[Illustration: ${alt}]` : '';
  }

  const inner = Array.from(el.childNodes).map(serializeInlineFormatting).join('');
  const trimmed = inner.replace(/\s+/g, ' ');
  if (!trimmed.trim()) return '';

  if (tag === 'em' || tag === 'i') {
    return `*${trimmed.trim()}*`;
  }
  if (tag === 'strong' || tag === 'b') {
    return `**${trimmed.trim()}**`;
  }
  return trimmed;
}

function stripHtmlToParagraphs(html: string): {
  content: string;
  heading?: string;
} {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  doc.querySelectorAll('script, style, nav, svg').forEach((el) => el.remove());

  const firstHeading = doc.querySelector('h1, h2')?.textContent?.replace(/\s+/g, ' ').trim();
  const blocks = Array.from(
    doc.querySelectorAll('p, h1, h2, h3, h4, blockquote, li')
  );

  if (blocks.length > 0) {
    const textChunks: string[] = [];
    for (const block of blocks) {
      const tag = block.tagName.toLowerCase();
      // Skip duplicate top heading already used as chapter title
      const rawText = (block.textContent || '').replace(/\s+/g, ' ').trim();
      if (rawText.length <= 1) continue;
      if ((tag === 'h1' || tag === 'h2') && textChunks.length === 0 && rawText === firstHeading) {
        continue;
      }

      const formatted = serializeInlineFormatting(block).replace(/\s+/g, ' ').trim();
      if (!formatted || formatted.length <= 1) continue;

      if (tag === 'blockquote') {
        textChunks.push(`*“${formatted.replace(/^["“]|["”]$/g, '')}”*`);
      } else if (tag === 'h3' || tag === 'h4') {
        textChunks.push(`**${formatted}**`);
      } else {
        textChunks.push(formatted);
      }
    }
    if (textChunks.length > 0) {
      return { content: textChunks.join('\n\n'), heading: firstHeading };
    }
  }

  return {
    content: (doc.body?.textContent || '')
      .replace(/\r/g, '')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim(),
    heading: firstHeading,
  };
}

export async function parseEpubFile(
  file: File,
  onProgress?: (label: string) => void,
  fontScale: FontScale = 'editorial'
): Promise<ParsedEpubResult> {
  onProgress?.('Reading EPUB archive…');
  const arrayBuffer = await file.arrayBuffer();
  const epub = ePub(arrayBuffer);

  await epub.ready;
  onProgress?.('Extracting metadata & cover…');

  const metadata = await epub.loaded.metadata;
  const title = (metadata.title || file.name.replace(/\.epub$/i, '')).trim();
  const author = (metadata.creator || 'Unknown Author').trim();
  const year = metadata.pubdate ? metadata.pubdate.slice(0, 4) : undefined;
  const description = metadata.description || undefined;

  let coverImageUrl: string | null = null;
  let spineColor =
    FALLBACK_SPINES[Math.abs(title.length * 7 + author.length) % FALLBACK_SPINES.length];
  let textColor = '#f5efe3';
  let accentColor = '#d6c19a';

  try {
    const rawCoverUrl = await epub.coverUrl();
    if (rawCoverUrl) {
      const response = await fetch(rawCoverUrl);
      const blob = await response.blob();
      coverImageUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });

      const img = await loadImageCorsSafe(coverImageUrl);
      if (img) {
        const palette = extractPaletteFromImage(img, spineColor);
        spineColor = palette.spineColor;
        textColor = palette.textColor;
        accentColor = palette.accentColor;
      }
    }
  } catch {
    // Embedded cover optional
  }

  onProgress?.('Extracting chapters…');
  const rawChapters: ChapterContent[] = [];
  const spineItems =
    (epub.spine as unknown as { items?: Array<{ href: string; linear?: boolean }> })
      .items || [];
  const tocLabels = new Map<string, string>();

  try {
    const nav = await epub.loaded.navigation;
    const walkToc = (items?: Array<{ href: string; label?: string; subitems?: Array<{ href: string; label?: string }> }>) => {
      items?.forEach((item) => {
        const cleanHref = item.href.split('#')[0];
        if (cleanHref && item.label) {
          tocLabels.set(cleanHref, item.label.trim());
          tocLabels.set(cleanHref.split('/').pop() || '', item.label.trim());
        }
        if (item.subitems?.length) walkToc(item.subitems);
      });
    };
    walkToc(nav?.toc);
  } catch {
    // Navigation toc optional
  }

  // Parse the full book cleanly (no 45-section cap!) with a high safety guard for huge omnibus files
  const maxSections = Math.min(spineItems.length, 400);
  for (let i = 0; i < maxSections; i++) {
    const item = spineItems[i];
    if (item.linear === false) continue;

    if (i > 0 && i % 10 === 0) {
      onProgress?.(`Extracting section ${i + 1} of ${maxSections}…`);
    }

    try {
      const section = epub.spine.get(item.href);
      if (!section) continue;
      const loaded = await section.load(epub.load.bind(epub));
      const htmlString =
        typeof loaded === 'string'
          ? loaded
          : (loaded as unknown as Element)?.outerHTML ||
            (loaded as unknown as Document)?.documentElement?.outerHTML ||
            '';

      const { content, heading } = stripHtmlToParagraphs(htmlString);
      if (content.length < 30) {
        section.unload();
        continue;
      }

      const chapterTitle =
        tocLabels.get(item.href) ||
        tocLabels.get(item.href.split('/').pop() || '') ||
        heading ||
        `Chapter ${rawChapters.length + 1}`;

      rawChapters.push({ title: chapterTitle, content });
      section.unload();
    } catch {
      // Skip malformed section and keep reading
    }
  }

  epub.destroy();

  if (rawChapters.length === 0) {
    rawChapters.push({
      title: 'Note',
      content:
        'This EPUB file could not be fully unpacked into plain text chapters. It may use DRM protection or image-based pages.',
    });
  }

  onProgress?.('Paginating book pages…');
  const { pages, chapters } = paginateChaptersWithToc(rawChapters, fontScale);

  const thickness = Math.min(0.29, Math.max(0.15, 0.14 + pages.length * 0.0009));
  const height = 0.78 + Math.min(0.12, (title.length % 7) * 0.018);

  return {
    chapterCount: rawChapters.length,
    pageCount: pages.length,
    book: {
      id: `epub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      author,
      year,
      description,
      spineColor,
      textColor,
      accentColor,
      coverImageUrl,
      height,
      thickness,
      depth: 0.57,
      pages,
      chapters,
      rawChapters,
      source: 'epub',
    },
  };
}

/**
 * Parses plain text (.txt) or Markdown (.md) files into chapters and paginated spreads.
 */
export async function parseTextBookFile(
  file: File,
  onProgress?: (label: string) => void,
  fontScale: FontScale = 'editorial'
): Promise<ParsedEpubResult> {
  onProgress?.('Reading text manuscript…');
  const raw = (await file.text()).replace(/\r\n/g, '\n');
  const isMarkdown = /\.md$/i.test(file.name);
  const title = file.name.replace(/\.(txt|md)$/i, '').replace(/[-_]+/g, ' ').trim();

  const rawChapters: ChapterContent[] = [];

  if (isMarkdown) {
    const sections = raw.split(/\n(?=##?\s+)/);
    for (const section of sections) {
      const lines = section.trim().split('\n');
      if (lines.length === 0) continue;
      const headingMatch = lines[0].match(/^##?\s+(.+)/);
      const chapTitle = headingMatch ? headingMatch[1].trim() : title;
      const body = (headingMatch ? lines.slice(1) : lines)
        .join('\n')
        .replace(/^###+\s+(.+)$/gm, '**$1**')
        .replace(/^>\s+(.+)$/gm, '*$1*')
        .trim();
      if (body.length > 10) {
        rawChapters.push({ title: chapTitle, content: body });
      }
    }
  } else {
    // Split plain text by explicit "Chapter ..." headings when present
    const sections = raw.split(/\n(?=(?:CHAPTER|Chapter|PART|Part)\s+[IVXLCDM\d]+)/);
    if (sections.length > 1) {
      sections.forEach((section, idx) => {
        const lines = section.trim().split('\n');
        const first = lines[0]?.trim() || '';
        const isHeading = /^(?:CHAPTER|Chapter|PART|Part)\s+[IVXLCDM\d]+/.test(first);
        const chapTitle = isHeading ? first : idx === 0 ? 'Prologue' : `Section ${idx + 1}`;
        const body = (isHeading ? lines.slice(1) : lines).join('\n').trim();
        if (body.length > 20) rawChapters.push({ title: chapTitle, content: body });
      });
    } else {
      // Chunk large plain text files cleanly into ~3000-char readable sections
      const paragraphs = raw.split(/\n{2,}/).filter((p) => p.trim().length > 0);
      let chunk: string[] = [];
      let chunkLen = 0;
      let sectionNum = 1;
      for (const p of paragraphs) {
        chunk.push(p.trim());
        chunkLen += p.length;
        if (chunkLen > 3200) {
          rawChapters.push({
            title: sectionNum === 1 ? title : `Part ${sectionNum}`,
            content: chunk.join('\n\n'),
          });
          chunk = [];
          chunkLen = 0;
          sectionNum += 1;
        }
      }
      if (chunk.length > 0) {
        rawChapters.push({
          title: sectionNum === 1 ? title : `Part ${sectionNum}`,
          content: chunk.join('\n\n'),
        });
      }
    }
  }

  if (rawChapters.length === 0) {
    rawChapters.push({
      title,
      content: raw.trim() || 'This file appears to be empty.',
    });
  }

  onProgress?.('Paginating book pages…');
  const { pages, chapters } = paginateChaptersWithToc(rawChapters, fontScale);
  const spineColor =
    FALLBACK_SPINES[Math.abs(title.length * 11) % FALLBACK_SPINES.length];

  return {
    chapterCount: rawChapters.length,
    pageCount: pages.length,
    book: {
      id: `txt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      author: 'Imported Manuscript',
      spineColor,
      textColor: '#f5efe3',
      accentColor: '#d6c19a',
      coverImageUrl: null,
      height: 0.8 + Math.min(0.1, (title.length % 6) * 0.016),
      thickness: Math.min(0.28, Math.max(0.15, 0.14 + pages.length * 0.0012)),
      depth: 0.56,
      pages,
      chapters,
      rawChapters,
      source: 'text',
    },
  };
}

/**
 * Parses PDF documents client-side using pdfjs-dist (bundled worker, works offline).
 */
export async function parsePdfBookFile(
  file: File,
  onProgress?: (label: string) => void,
  fontScale: FontScale = 'editorial'
): Promise<ParsedEpubResult> {
  onProgress?.('Loading PDF reader…');
  const [pdfjs, workerUrlModule] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrlModule.default;

  onProgress?.('Reading PDF pages…');
  const arrayBuffer = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: arrayBuffer }).promise;

  const title = file.name.replace(/\.pdf$/i, '').replace(/[-_]+/g, ' ').trim() || 'Imported PDF';
  let author = 'PDF Document';
  try {
    const meta = await doc.getMetadata();
    const info = meta?.info as { Title?: string; Author?: string } | undefined;
    if (info?.Author?.trim()) author = info.Author.trim();
  } catch {
    // Metadata optional
  }

  const maxPages = Math.min(doc.numPages, 350);
  const rawChapters: ChapterContent[] = [];
  let buffer: string[] = [];
  let bufferLen = 0;
  let sectionIdx = 1;

  for (let i = 1; i <= maxPages; i++) {
    if (i % 10 === 0 || i === 1) {
      onProgress?.(`Extracting PDF page ${i} of ${maxPages}…`);
    }
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const lineParts: string[] = [];
    let currentLine = '';
    for (const item of content.items) {
      if ('str' in item) {
        currentLine += item.str;
        if (item.hasEOL) {
          if (currentLine.trim()) lineParts.push(currentLine.trim());
          currentLine = '';
        } else {
          currentLine += ' ';
        }
      }
    }
    if (currentLine.trim()) lineParts.push(currentLine.trim());
    const pageText = lineParts.join(' ').replace(/\s+/g, ' ').trim();
    if (pageText.length > 0) {
      buffer.push(pageText);
      bufferLen += pageText.length;
    }
    if (bufferLen >= 3400 || i === maxPages) {
      if (buffer.length > 0) {
        rawChapters.push({
          title: sectionIdx === 1 ? title : `Section ${sectionIdx}`,
          content: buffer.join('\n\n'),
        });
        sectionIdx += 1;
        buffer = [];
        bufferLen = 0;
      }
    }
  }

  if (rawChapters.length === 0) {
    rawChapters.push({
      title,
      content: 'This PDF appears to contain scanned images without selectable text.',
    });
  }

  onProgress?.('Paginating PDF pages…');
  const { pages, chapters } = paginateChaptersWithToc(rawChapters, fontScale);
  const spineColor =
    FALLBACK_SPINES[Math.abs(title.length * 13 + doc.numPages) % FALLBACK_SPINES.length];

  return {
    chapterCount: rawChapters.length,
    pageCount: pages.length,
    book: {
      id: `pdf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      author,
      spineColor,
      textColor: '#f5efe3',
      accentColor: '#d6c19a',
      coverImageUrl: null,
      height: 0.82 + Math.min(0.1, (title.length % 5) * 0.018),
      thickness: Math.min(0.3, Math.max(0.16, 0.14 + pages.length * 0.001)),
      depth: 0.57,
      pages,
      chapters,
      rawChapters,
      source: 'pdf',
    },
  };
}

export async function parseBookFile(
  file: File,
  onProgress?: (label: string) => void,
  fontScale: FontScale = 'editorial'
): Promise<ParsedEpubResult> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.epub')) {
    return parseEpubFile(file, onProgress, fontScale);
  }
  if (lower.endsWith('.pdf')) {
    return parsePdfBookFile(file, onProgress, fontScale);
  }
  if (lower.endsWith('.txt') || lower.endsWith('.md')) {
    return parseTextBookFile(file, onProgress, fontScale);
  }
  throw new Error('Unsupported file type. Please choose a .epub, .pdf, .txt, or .md file.');
}
