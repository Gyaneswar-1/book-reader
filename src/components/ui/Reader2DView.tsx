import {
  ArrowLeft,
  Bookmark,
  BookText,
  ChevronLeft,
  ChevronRight,
  List,
  Search,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useRef } from 'react';
import { FRONT_COVER_SPREAD, useBookStore } from '../../store/useBookStore';
import { renderRichTextWithHighlights } from './SelectTextOverlay';

/**
 * Accessible lightweight 2D Reader fallback (great for mobile, low-GPU laptops, or focus reading).
 */
export function Reader2DView() {
  const books = useBookStore((s) => s.books);
  const activeBookId = useBookStore((s) => s.activeBookId);
  const spreadIndex = useBookStore((s) => s.spreadIndex);
  const settings = useBookStore((s) => s.settings);
  const bookmarks = useBookStore((s) => s.bookmarks);
  const highlights = useBookStore((s) => s.highlights);
  const progress = useBookStore((s) => s.progress);
  const isSpeaking = useBookStore((s) => s.isSpeaking);

  const openBook = useBookStore((s) => s.openBook);
  const closeBook = useBookStore((s) => s.closeBook);
  const requestFlip = useBookStore((s) => s.requestFlip);
  const toggleBookmark = useBookStore((s) => s.toggleBookmarkForCurrentSpread);
  const setReaderDrawerTab = useBookStore((s) => s.setReaderDrawerTab);
  const setViewMode = useBookStore((s) => s.setViewMode);
  const openDictionary = useBookStore((s) => s.openDictionary);
  const toggleReadAloud = useBookStore((s) => s.toggleReadAloud);

  const swipeRef = useRef<number | null>(null);
  const activeBook = books.find((b) => b.id === activeBookId) ?? null;

  const isEvening = settings.lightingMood === 'evening';
  const paperBg =
    settings.paperTone === 'ivory'
      ? '#f7f6f2'
      : settings.paperTone === 'sepia'
        ? '#e9dcc5'
        : '#f3ede0';
  const textSize =
    settings.fontScale === 'compact'
      ? 'text-[15px]'
      : settings.fontScale === 'large'
        ? 'text-[20px]'
        : 'text-[17px]';

  const fontStack =
    settings.fontFamily === 'literata'
      ? '"Literata", Georgia, serif'
      : settings.fontFamily === 'lora'
        ? '"Lora", Georgia, serif'
        : settings.fontFamily === 'serif4'
          ? '"Source Serif 4", Georgia, serif'
          : settings.fontFamily === 'hyperlegible'
            ? '"Atkinson Hyperlegible", "Inter", sans-serif'
            : settings.fontFamily === 'sans'
              ? '"Inter", sans-serif'
              : '"EB Garamond", Georgia, serif';

  if (!activeBook) {
    return (
      <div
        className={`h-full w-full overflow-y-auto px-6 pt-24 pb-16 transition-colors ${
          isEvening ? 'bg-[#1c1815] text-neutral-100' : 'bg-[#faf8f4] text-neutral-900'
        }`}
      >
        <div className="mx-auto max-w-4xl">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display-serif text-3xl font-medium">
                2D Bookshelf
              </h2>
              <p className="mt-1 text-xs opacity-60">
                Lightweight focus view — all your books, bookmarks &amp; progress stay in sync with 3D.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              className="cursor-pointer rounded-full border border-neutral-300/60 bg-white px-4 py-2 text-xs font-medium text-neutral-800 shadow-xs hover:bg-neutral-50"
            >
              Switch back to 3D Shelf
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
            {books.map((book) => {
              const p = progress[book.id];
              const pct =
                p && book.pages.length > 0
                  ? Math.min(100, Math.round((p.pagesRead / book.pages.length) * 100))
                  : 0;
              return (
                <button
                  key={book.id}
                  type="button"
                  onClick={() => openBook(book.id)}
                  className={`group flex cursor-pointer flex-col overflow-hidden rounded-2xl border p-3 text-left transition hover:-translate-y-0.5 hover:shadow-md ${
                    isEvening
                      ? 'border-white/10 bg-white/5'
                      : 'border-neutral-200 bg-white'
                  }`}
                >
                  <div
                    className="mb-3 flex aspect-[2/3] w-full flex-col justify-between overflow-hidden rounded-xl p-3"
                    style={{
                      backgroundColor: book.spineColor,
                      color: book.textColor,
                    }}
                  >
                    {book.coverImageUrl ? (
                      <img
                        src={book.coverImageUrl}
                        alt={book.title}
                        className="-m-3 h-[calc(100%+1.5rem)] w-[calc(100%+1.5rem)] max-w-none object-cover"
                      />
                    ) : (
                      <>
                        <span className="text-[10px] tracking-widest uppercase opacity-75">
                          {book.year ?? 'Edition'}
                        </span>
                        <span className="font-display-serif text-lg leading-tight font-medium">
                          {book.title}
                        </span>
                        <span className="text-[11px] opacity-80">{book.author}</span>
                      </>
                    )}
                  </div>
                  <p className="truncate font-display-serif text-base font-medium">
                    {book.title}
                  </p>
                  <p className="truncate text-[11px] opacity-60">
                    {book.author} · {pct > 0 ? `${pct}%` : `${book.pages.length} pp.`}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  const pageLeft =
    spreadIndex >= 0 ? activeBook.pages[spreadIndex] ?? null : null;
  const pageRight =
    spreadIndex >= 0 ? activeBook.pages[spreadIndex + 1] ?? null : null;
  const isBookmarked = bookmarks.some(
    (bm) => bm.bookId === activeBook.id && bm.spreadIndex === spreadIndex
  );

  return (
    <div
      className={`flex h-full w-full flex-col items-center justify-center px-4 pt-20 pb-20 transition-colors ${
        isEvening ? 'bg-[#1c1815]' : 'bg-[#f1ece2]'
      }`}
      onTouchStart={(e) => {
        swipeRef.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (swipeRef.current === null) return;
        const dx = (e.changedTouches[0]?.clientX ?? 0) - swipeRef.current;
        swipeRef.current = null;
        if (Math.abs(dx) > 50) requestFlip(dx < 0 ? 'next' : 'prev');
      }}
    >
      <div className="mb-3 flex w-full max-w-4xl items-center justify-between gap-2">
        <button
          type="button"
          onClick={closeBook}
          className="glass-button inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium text-neutral-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Shelf</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openDictionary('')}
            className="glass-button cursor-pointer rounded-full p-2 text-neutral-700"
            title="Open dictionary (D)"
          >
            <BookText className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={toggleReadAloud}
            className={`glass-button cursor-pointer rounded-full p-2 ${
              isSpeaking ? 'text-amber-700' : 'text-neutral-700'
            }`}
            title={isSpeaking ? 'Stop reading aloud (R)' : 'Read aloud (R)'}
          >
            {isSpeaking ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setReaderDrawerTab('toc')}
            className="glass-button cursor-pointer rounded-full p-2 text-neutral-700"
            title="Table of contents"
          >
            <List className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setReaderDrawerTab('search')}
            className="glass-button cursor-pointer rounded-full p-2 text-neutral-700"
            title="Search in book"
          >
            <Search className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => toggleBookmark()}
            className={`glass-button cursor-pointer rounded-full p-2 ${
              isBookmarked ? 'text-red-700' : 'text-neutral-700'
            }`}
            title="Toggle bookmark"
          >
            <Bookmark className={`h-4 w-4 ${isBookmarked ? 'fill-current' : ''}`} />
          </button>
        </div>
      </div>

      <div
        className="relative flex w-full max-w-4xl flex-1 overflow-hidden rounded-2xl border border-black/10 shadow-2xl"
        style={{ backgroundColor: paperBg, color: '#26201a' }}
      >
        {spreadIndex === FRONT_COVER_SPREAD ? (
          <div className="flex w-full flex-col items-center justify-center p-10 text-center">
            <h1 className="font-display-serif text-4xl font-medium">
              {activeBook.title}
            </h1>
            <p className="mt-2 text-sm text-neutral-600">{activeBook.author}</p>
            <button
              type="button"
              onClick={() => requestFlip('next')}
              className="mt-8 cursor-pointer rounded-full bg-neutral-900 px-6 py-2.5 text-xs font-medium text-white"
            >
              Open Book
            </button>
          </div>
        ) : (
          <div
            data-readable-page="true"
            className="grid w-full grid-cols-1 divide-y divide-black/10 overflow-y-auto select-text md:grid-cols-2 md:divide-x md:divide-y-0"
          >
            {[pageLeft, pageRight].map((page, sideIdx) => {
              const pageHighlights = page
                ? highlights.filter(
                    (h) => h.bookId === activeBook.id && h.pageNumber === page.pageNumber
                  )
                : [];
              return (
                <div
                  key={sideIdx}
                  style={{ fontFamily: fontStack }}
                  className={`flex flex-col justify-between p-7 sm:p-10 ${textSize}`}
                >
                  {page ? (
                    <div>
                      <div className="mb-4 text-center text-[10px] font-semibold tracking-widest uppercase text-neutral-500">
                        {page.chapterTitle ?? activeBook.title}
                      </div>
                      {page.isChapterStart && page.chapterTitle && (
                        <h2 className="mb-5 font-display-serif text-2xl font-semibold text-neutral-900">
                          {page.chapterTitle}
                        </h2>
                      )}
                      {page.body.split(/\n{2,}/).map((para, pIdx) => (
                        <p key={`${page.pageNumber}-${pIdx}`} className="mb-4 leading-relaxed">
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
                    <div className="mt-4 text-center text-xs text-neutral-500 tabular-nums">
                      {page.pageNumber} / {activeBook.pages.length}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <button
          type="button"
          onClick={() => requestFlip('prev')}
          aria-label="Previous spread"
          className="absolute top-1/2 left-2 -translate-y-1/2 cursor-pointer rounded-full bg-white/75 p-2 text-neutral-700 shadow-sm hover:bg-white"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => requestFlip('next')}
          aria-label="Next spread"
          className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded-full bg-white/75 p-2 text-neutral-700 shadow-sm hover:bg-white"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
