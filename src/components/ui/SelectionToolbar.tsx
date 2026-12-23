import { BookText, Copy, Highlighter, Quote } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useBookStore } from '../../store/useBookStore';
import { cleanWord } from '../../utils/dictionary';

interface SelectionState {
  text: string;
  x: number;
  y: number;
}

/**
 * Floating contextual toolbar whenever the user highlights text inside the reader
 * (works automatically in 2D mode and inside the 3D Select & Dictionary overlay).
 */
export function SelectionToolbar() {
  const phase = useBookStore((s) => s.phase);
  const activeBookId = useBookStore((s) => s.activeBookId);
  const spreadIndex = useBookStore((s) => s.spreadIndex);
  const books = useBookStore((s) => s.books);

  const openDictionary = useBookStore((s) => s.openDictionary);
  const addQuote = useBookStore((s) => s.addQuote);
  const addHighlight = useBookStore((s) => s.addHighlight);
  const pushToast = useBookStore((s) => s.pushToast);

  const [selection, setSelection] = useState<SelectionState | null>(null);

  useEffect(() => {
    const updateSelection = () => {
      if (phase !== 'reading' || !activeBookId) {
        setSelection(null);
        return;
      }
      const sel = window.getSelection();
      const raw = sel?.toString().trim() ?? '';
      if (!sel || !raw || sel.rangeCount === 0) {
        setSelection(null);
        return;
      }

      // Only activate for selections inside a readable page surface
      const anchorEl =
        sel.anchorNode instanceof HTMLElement
          ? sel.anchorNode
          : sel.anchorNode?.parentElement;
      if (!anchorEl?.closest('[data-readable-page="true"]')) {
        setSelection(null);
        return;
      }

      const rect = sel.getRangeAt(0).getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        setSelection(null);
        return;
      }

      setSelection({
        text: raw.slice(0, 400),
        x: Math.min(window.innerWidth - 150, Math.max(150, rect.left + rect.width / 2)),
        y: Math.max(66, rect.top - 12),
      });
    };

    document.addEventListener('mouseup', updateSelection);
    document.addEventListener('touchend', updateSelection);
    document.addEventListener('keyup', updateSelection);
    return () => {
      document.removeEventListener('mouseup', updateSelection);
      document.removeEventListener('touchend', updateSelection);
      document.removeEventListener('keyup', updateSelection);
    };
  }, [phase, activeBookId]);

  if (!selection || !activeBookId) return null;

  const book = books.find((b) => b.id === activeBookId);
  const pageNumber = book
    ? Math.max(1, Math.min(book.pages.length, spreadIndex + 1))
    : 1;
  const firstWord = cleanWord(selection.text.split(/\s+/)[0] ?? '');

  const clearSelection = () => {
    window.getSelection()?.removeAllRanges();
    setSelection(null);
  };

  return (
    <div
      className="fixed z-50 flex -translate-x-1/2 -translate-y-full items-center gap-1 rounded-full border border-neutral-800/15 bg-neutral-900/94 px-2 py-1.5 text-[11px] font-medium text-white shadow-2xl backdrop-blur-md"
      style={{ left: selection.x, top: selection.y }}
      onMouseDown={(e) => e.preventDefault()}
    >
      {firstWord && (
        <button
          type="button"
          onClick={() => {
            openDictionary(firstWord, pageNumber);
            clearSelection();
          }}
          className="flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 hover:bg-white/15"
        >
          <BookText className="h-3 w-3 text-amber-300" />
          <span>Define</span>
        </button>
      )}
      <button
        type="button"
        onClick={() => {
          addHighlight({
            bookId: activeBookId,
            pageNumber,
            text: selection.text,
            color: 'amber',
          });
          clearSelection();
        }}
        className="flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 hover:bg-white/15"
      >
        <Highlighter className="h-3 w-3 text-yellow-300" />
        <span>Highlight</span>
      </button>
      <button
        type="button"
        onClick={() => {
          addQuote({
            bookId: activeBookId,
            pageNumber,
            text: selection.text,
          });
          clearSelection();
        }}
        className="flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 hover:bg-white/15"
      >
        <Quote className="h-3 w-3 text-emerald-300" />
        <span>Quote</span>
      </button>
      <button
        type="button"
        onClick={() => {
          navigator.clipboard?.writeText(selection.text).catch(() => {});
          pushToast('Copied to clipboard', 'info');
          clearSelection();
        }}
        className="flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 hover:bg-white/15"
      >
        <Copy className="h-3 w-3 text-neutral-300" />
        <span>Copy</span>
      </button>
    </div>
  );
}
