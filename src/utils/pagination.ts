import type {
  Book,
  BookPage,
  ChapterContent,
  ChapterTocEntry,
  FontScale,
} from '../types/book';

export type ChapterInput = ChapterContent;

export interface PaginationResult {
  pages: BookPage[];
  chapters: ChapterTocEntry[];
}

const FONT_SCALE_LAYOUT: Record<
  FontScale,
  { charsPerLine: number; maxLines: number; maxLinesChapterStart: number }
> = {
  compact: { charsPerLine: 52, maxLines: 24, maxLinesChapterStart: 19 },
  editorial: { charsPerLine: 44, maxLines: 21, maxLinesChapterStart: 16 },
  large: { charsPerLine: 36, maxLines: 17, maxLinesChapterStart: 13 },
};

function wrapParagraph(text: string, maxChars: number): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (!word) continue;
    // Strip markdown markers only when estimating visible character width
    const visibleLen = word.replace(/\*\*/g, '').replace(/(?<!\w)\*|\*(?!\w)/g, '').length;
    const currentVisible = current
      .replace(/\*\*/g, '')
      .replace(/(?<!\w)\*|\*(?!\w)/g, '').length;
    if (!current) {
      current = word;
    } else if (currentVisible + 1 + visibleLen <= maxChars) {
      current += ' ' + word;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Splits chapter prose into balanced pages tuned to the active font scale,
 * and returns both pages and a chapter Table of Contents map.
 */
export function paginateChaptersWithToc(
  chapters: ChapterInput[],
  fontScale: FontScale = 'editorial'
): PaginationResult {
  const layout = FONT_SCALE_LAYOUT[fontScale];
  const pages: BookPage[] = [];
  const toc: ChapterTocEntry[] = [];
  let pageNumber = 1;

  for (const chapter of chapters) {
    const rawParagraphs = chapter.content
      .split(/\n{2,}|\r\n\r\n/)
      .map((p) => p.replace(/\n/g, ' ').trim())
      .filter((p) => p.length > 0);

    if (rawParagraphs.length === 0) continue;

    toc.push({ title: chapter.title, startPage: pageNumber });

    let isChapterStart = true;
    let currentLines: string[] = [];
    let currentParagraphs: string[] = [];

    const flushPage = () => {
      if (currentParagraphs.length === 0) return;
      pages.push({
        chapterTitle: chapter.title,
        body: currentParagraphs.join('\n\n'),
        pageNumber: pageNumber++,
        isChapterStart,
      });
      isChapterStart = false;
      currentLines = [];
      currentParagraphs = [];
    };

    for (const para of rawParagraphs) {
      const wrapped = wrapParagraph(para, layout.charsPerLine);
      const limit = isChapterStart ? layout.maxLinesChapterStart : layout.maxLines;
      const gap = currentLines.length > 0 ? 1 : 0;

      if (currentLines.length + gap + wrapped.length <= limit) {
        if (gap) currentLines.push('');
        currentLines.push(...wrapped);
        currentParagraphs.push(para);
      } else if (wrapped.length <= limit) {
        flushPage();
        currentLines.push(...wrapped);
        currentParagraphs.push(para);
      } else {
        // Long paragraph: split cleanly across page boundaries
        let remainingWords = para.split(/\s+/);
        while (remainingWords.length > 0) {
          const activeLimit = isChapterStart
            ? layout.maxLinesChapterStart
            : layout.maxLines;
          const activeGap = currentLines.length > 0 ? 1 : 0;
          const availableLines = activeLimit - currentLines.length - activeGap;

          if (availableLines < 3) {
            flushPage();
            continue;
          }

          let chunk = '';
          let consumed = 0;
          const testLines: string[] = [];
          while (consumed < remainingWords.length) {
            const candidate = chunk
              ? `${chunk} ${remainingWords[consumed]}`
              : remainingWords[consumed];
            const wrappedCandidate = wrapParagraph(candidate, layout.charsPerLine);
            if (wrappedCandidate.length <= availableLines) {
              chunk = candidate;
              testLines.length = 0;
              testLines.push(...wrappedCandidate);
              consumed++;
            } else {
              break;
            }
          }

          if (consumed === 0) {
            chunk = remainingWords[0];
            consumed = 1;
          }

          if (activeGap) currentLines.push('');
          currentLines.push(...testLines);
          currentParagraphs.push(chunk);
          remainingWords = remainingWords.slice(consumed);

          if (remainingWords.length > 0) {
            flushPage();
          }
        }
      }
    }

    flushPage();
  }

  return { pages, chapters: toc };
}

export function paginateChapters(
  chapters: ChapterInput[],
  fontScale: FontScale = 'editorial'
): BookPage[] {
  return paginateChaptersWithToc(chapters, fontScale).pages;
}

export function deriveTocFromPages(pages: BookPage[]): ChapterTocEntry[] {
  const toc: ChapterTocEntry[] = [];
  const seen = new Set<string>();
  for (const page of pages) {
    if (page.chapterTitle && (page.isChapterStart || !seen.has(page.chapterTitle))) {
      if (!seen.has(page.chapterTitle)) {
        seen.add(page.chapterTitle);
        toc.push({ title: page.chapterTitle, startPage: page.pageNumber });
      }
    }
  }
  return toc;
}

/**
 * Computes shelf slot X positions cleanly left-to-right across multi-bay shelves
 * so books NEVER overlap even when a user uploads dozens of volumes.
 */
export const SHELF_CONFIG = {
  width: 4.32,
  depth: 0.72,
  plankThickness: 0.072,
  sideThickness: 0.068,
  tiersY: [2.42, 1.38] as const,
  bookZOffset: 0.04,
  innerPadding: 0.14,
  bookGap: 0.022,
  rightPropReserve: 0.36, // Reserve space for ceramic vase on tier 0
  leftClockReserve: 0.96, // Reserve left side of lower shelf (tier 1) for 8-bit digital clock
};

function getUsableBounds(tier: 0 | 1) {
  const usableMinX =
    -SHELF_CONFIG.width / 2 +
    SHELF_CONFIG.sideThickness +
    SHELF_CONFIG.innerPadding +
    (tier === 1 ? SHELF_CONFIG.leftClockReserve : 0);
  const usableMaxX =
    SHELF_CONFIG.width / 2 -
    SHELF_CONFIG.sideThickness -
    SHELF_CONFIG.innerPadding -
    (tier === 0 ? SHELF_CONFIG.rightPropReserve : 0);
  return { usableMinX, usableMaxX };
}

/**
 * Lays out books cleanly across shelf bays:
 * - Upper shelf (tier 0): left → right
 * - Lower shelf (tier 1): right → left (leaving left side open for the 8-bit digital clock)
 */
export function layoutBooksAcrossBays(books: Book[]): Book[] {
  let bayIndex = 0;
  let tier: 0 | 1 = 0;
  let cursorLeft = getUsableBounds(0).usableMinX + 0.06;
  let cursorRight = getUsableBounds(1).usableMaxX - 0.04;

  return books.map((book) => {
    let bounds = getUsableBounds(tier);
    let centerX: number;

    if (tier === 0) {
      if (cursorLeft + book.thickness > bounds.usableMaxX) {
        tier = 1;
        bounds = getUsableBounds(1);
        cursorRight = bounds.usableMaxX - 0.04;
      }
    } else if (cursorRight - book.thickness < bounds.usableMinX) {
      bayIndex += 1;
      tier = 0;
      bounds = getUsableBounds(0);
      cursorLeft = bounds.usableMinX + 0.06;
    }

    if (tier === 0) {
      centerX = cursorLeft + book.thickness / 2;
      cursorLeft += book.thickness + SHELF_CONFIG.bookGap;
    } else {
      centerX = cursorRight - book.thickness / 2;
      cursorRight -= book.thickness + SHELF_CONFIG.bookGap;
    }

    const centerY = SHELF_CONFIG.tiersY[tier] + book.height / 2;
    const centerZ = SHELF_CONFIG.bookZOffset;

    return {
      ...book,
      bayIndex,
      shelfIndex: tier,
      slotPosition: [centerX, centerY, centerZ] as [number, number, number],
    };
  });
}

export function computeNextSlotPosition(
  existingBooks: Array<{
    bayIndex?: number;
    shelfIndex: 0 | 1;
    slotPosition: [number, number, number];
    thickness: number;
  }>,
  newThickness: number,
  newHeight: number
): { bayIndex: number; shelfIndex: 0 | 1; slotPosition: [number, number, number] } {
  const maxBay = existingBooks.reduce((m, b) => Math.max(m, b.bayIndex ?? 0), 0);

  for (let bay = 0; bay <= maxBay; bay++) {
    // Prefer stacking NEW books on the lower shelf (tier 1) RIGHT → LEFT beside the clock
    for (const tier of [1, 0] as const) {
      const { usableMinX, usableMaxX } = getUsableBounds(tier);
      const tierBooks = existingBooks
        .filter((b) => (b.bayIndex ?? 0) === bay && b.shelfIndex === tier)
        .sort((a, b) => a.slotPosition[0] - b.slotPosition[0]);

      if (tier === 1) {
        let nextRightX = usableMaxX - 0.04;
        if (tierBooks.length > 0) {
          const leftmost = tierBooks[0];
          nextRightX =
            leftmost.slotPosition[0] - leftmost.thickness / 2 - SHELF_CONFIG.bookGap;
        }
        if (nextRightX - newThickness >= usableMinX) {
          return {
            bayIndex: bay,
            shelfIndex: tier,
            slotPosition: [
              nextRightX - newThickness / 2,
              SHELF_CONFIG.tiersY[tier] + newHeight / 2,
              SHELF_CONFIG.bookZOffset,
            ],
          };
        }
      } else {
        let nextLeftX = usableMinX + 0.06;
        if (tierBooks.length > 0) {
          const rightmost = tierBooks[tierBooks.length - 1];
          nextLeftX =
            rightmost.slotPosition[0] + rightmost.thickness / 2 + SHELF_CONFIG.bookGap;
        }
        if (nextLeftX + newThickness <= usableMaxX) {
          return {
            bayIndex: bay,
            shelfIndex: tier,
            slotPosition: [
              nextLeftX + newThickness / 2,
              SHELF_CONFIG.tiersY[tier] + newHeight / 2,
              SHELF_CONFIG.bookZOffset,
            ],
          };
        }
      }
    }
  }

  // Open a fresh shelf bay cleanly (zero overlap!)
  const nextBay = maxBay + 1;
  const { usableMinX } = getUsableBounds(0);
  return {
    bayIndex: nextBay,
    shelfIndex: 0,
    slotPosition: [
      usableMinX + 0.06 + newThickness / 2,
      SHELF_CONFIG.tiersY[0] + newHeight / 2,
      SHELF_CONFIG.bookZOffset,
    ],
  };
}
