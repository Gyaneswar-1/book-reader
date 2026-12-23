import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useBookStore } from '../../store/useBookStore';
import type { HighlightEntry } from '../../types/book';

function highlightSegments(
  text: string,
  highlights: HighlightEntry[]
): Array<{ text: string; color?: HighlightEntry['color'] }> {
  if (!highlights.length) return [{ text }];
  let segments: Array<{ text: string; color?: HighlightEntry['color'] }> = [{ text }];
  for (const hl of highlights) {
    const needle = hl.text.trim();
    if (!needle) continue;
    const next: typeof segments = [];
    for (const seg of segments) {
      if (seg.color) {
        next.push(seg);
        continue;
      }
      const idx = seg.text.toLowerCase().indexOf(needle.toLowerCase());
      if (idx === -1) {
        next.push(seg);
      } else {
        if (idx > 0) next.push({ text: seg.text.slice(0, idx) });
        next.push({ text: seg.text.slice(idx, idx + needle.length), color: hl.color });
        if (idx + needle.length < seg.text.length) {
          next.push({ text: seg.text.slice(idx + needle.length) });
        }
      }
    }
    segments = next;
  }
  return segments;
}

export function renderRichTextWithHighlights(
  raw: string,
  highlights: HighlightEntry[],
  onWordDoubleClick?: (word: string) => void
) {
  const parts = raw.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, pIdx) => {
    let bold = false;
    let italic = false;
    let content = part;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      bold = true;
      content = part.slice(2, -2);
    } else if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      italic = true;
      content = part.slice(1, -1);
    }
    const segs = highlightSegments(content, highlights);
    return (
      <span
        key={pIdx}
        className={`${bold ? 'font-semibold' : ''} ${italic ? 'italic' : ''}`}
        onDoubleClick={() => {
          const w = window.getSelection()?.toString().trim();
          if (w && onWordDoubleClick) onWordDoubleClick(w);
        }}
      >
        {segs.map((s, sIdx) =>
          s.color ? (
            <mark
              key={sIdx}
              className={`rounded-xs px-0.5 text-inherit ${
                s.color === 'sage'
                  ? 'bg-emerald-200/70'
                  : s.color === 'rose'
                    ? 'bg-rose-200/70'
                    : 'bg-amber-200/80'
              }`}
            >
              {s.text}
            </mark>
          ) : (
            <span key={sIdx}>{s.text}</span>
          )
        )}
      </span>
    );
  });
}

/**
 * Crisp selectable-text reading lens overlaid on top of the 3D scene so users can
 * select words/sentences, highlight passages, copy quotes, or double-click any word
 * to open the dictionary without ever leaving 3D mode.
 */
export function SelectTextOverlay() {
  const selectMode = useBookStore((s) => s.selectMode);
  const setSelectMode = useBookStore((s) => s.setSelectMode);
  const viewMode = useBookStore((s) => s.viewMode);
  const phase = useBookStore((s) => s.phase);
  const books = useBookStore((s) => s.books);
  const activeBookId = useBookStore((s) => s.activeBookId);
  const spreadIndex = useBookStore((s) => s.spreadIndex);
  const settings = useBookStore((s) => s.settings);
  const highlights = useBookStore((s) => s.highlights);
  const openDictionary = useBookStore((s) => s.openDictionary);
  const requestFlip = useBookStore((s) => s.requestFlip);

  if (!selectMode || viewMode !== '3d' || phase !== 'reading' || !activeBookId) {
    return null;
  }

  const book = books.find((b) => b.id === activeBookId);
  if (!book || spreadIndex < 0) return null;

  const pageLeft = book.pages[spreadIndex] ?? null;
  const pageRight = book.pages[spreadIndex + 1] ?? null;

  const paperBg =
    settings.paperTone === 'ivory'
      ? 'rgba(247, 246, 242, 0.96)'
      : settings.paperTone === 'sepia'
        ? 'rgba(233, 220, 197, 0.96)'
        : 'rgba(243, 237, 224, 0.96)';

  const textSize =
    settings.fontScale === 'compact'
      ? 'text-[14.5px]'
      : settings.fontScale === 'large'
        ? 'text-[19px]'
        : 'text-[16.5px]';

  const fontStack =
    settings.fontFamily === 'literata'
      ? '"Literata", Georgia, serif'
      : settings.fontFamily === 'lora'
        ? '"Lora", Georgia, serif'
        : settings.fontFamily === 'serif4'
          ? '"Source Serif 4", Georgia, serif'
          : settings.fontFamily === 'sans'
            ? '"Inter", sans-serif'
            : '"EB Garamond", Georgia, serif';

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/15 px-4 pt-20 pb-24 backdrop-blur-[2px]"
      onClick={() => setSelectMode(false)}
    >
      <div
        className="relative flex max-h-full w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-amber-900/15 shadow-2xl"
        style={{ backgroundColor: paperBg, color: '#241e19' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-black/8 px-5 py-2.5 text-[11px] text-neutral-600">
          <span className="font-medium">
            Select Text &amp; Dictionary Mode · Double-click any word to define, or highlight a passage
          </span>
          <button
            type="button"
            onClick={() => setSelectMode(false)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-black/8 px-2.5 py-1 font-medium text-neutral-800 hover:bg-black/15"
          >
            <X className="h-3 w-3" />
            <span>Back to 3D</span>
          </button>
        </div>

        <div
          data-readable-page="true"
          className="grid flex-1 grid-cols-1 divide-y divide-black/10 overflow-y-auto select-text md:grid-cols-2 md:divide-x md:divide-y-0"
        >
          {[pageLeft, pageRight].map((page, sideIdx) => {
            const pageHighlights = page
              ? highlights.filter(
                  (h) => h.bookId === book.id && h.pageNumber === page.pageNumber
                )
              : [];
            return (
              <div
                key={sideIdx}
                style={{ fontFamily: fontStack }}
                className={`flex flex-col justify-between p-7 sm:p-9 ${textSize}`}
              >
                {page ? (
                  <div>
                    <div className="mb-3 text-center text-[10px] font-semibold tracking-widest uppercase text-neutral-500">
                      {page.chapterTitle ?? book.title}
                    </div>
                    {page.isChapterStart && page.chapterTitle && (
                      <h2 className="mb-4 font-display-serif text-2xl font-semibold text-neutral-900">
                        {page.chapterTitle}
                      </h2>
                    )}
                    {page.body.split(/\n{2,}/).map((para, pIdx) => (
                      <p key={pIdx} className="mb-3.5 leading-relaxed">
                        {renderRichTextWithHighlights(para, pageHighlights, (word) =>
                          openDictionary(word, page.pageNumber)
                        )}
                      </p>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-1 items-center justify-center italic text-neutral-400">
                    — Fin —
                  </div>
                )}
                {page && (
                  <div className="mt-4 text-center text-xs tabular-nums text-neutral-500">
                    {page.pageNumber} / {book.pages.length}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => requestFlip('prev')}
          aria-label="Previous spread"
          className="absolute top-1/2 left-2 -translate-y-1/2 cursor-pointer rounded-full bg-white/80 p-1.5 text-neutral-700 shadow-sm hover:bg-white"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => requestFlip('next')}
          aria-label="Next spread"
          className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded-full bg-white/80 p-1.5 text-neutral-700 shadow-sm hover:bg-white"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
