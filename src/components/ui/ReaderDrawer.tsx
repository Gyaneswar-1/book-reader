import {
  Bookmark as BookmarkIcon,
  BookText,
  Download,
  ImageDown,
  List,
  Quote,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useBookStore } from '../../store/useBookStore';
import { deriveTocFromPages } from '../../utils/pagination';
import { downloadQuoteCardPng } from '../../utils/quoteCard';

function formatSnippet(body: string, query: string): string {
  const clean = body.replace(/\*\*/g, '').replace(/\*/g, '').replace(/\s+/g, ' ');
  const idx = clean.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) return clean.slice(0, 120);
  const start = Math.max(0, idx - 34);
  const end = Math.min(clean.length, idx + query.length + 72);
  return `${start > 0 ? '…' : ''}${clean.slice(start, end)}${end < clean.length ? '…' : ''}`;
}

export function ReaderDrawer() {
  const tab = useBookStore((s) => s.readerDrawerTab);
  const setTab = useBookStore((s) => s.setReaderDrawerTab);
  const books = useBookStore((s) => s.books);
  const activeBookId = useBookStore((s) => s.activeBookId);
  const spreadIndex = useBookStore((s) => s.spreadIndex);
  const bookmarks = useBookStore((s) => s.bookmarks);
  const quotes = useBookStore((s) => s.quotes);
  const vocab = useBookStore((s) => s.vocab);
  const highlights = useBookStore((s) => s.highlights);
  const notes = useBookStore((s) => s.notes);
  const paperTone = useBookStore((s) => s.settings.paperTone);

  const jumpToPage = useBookStore((s) => s.jumpToPage);
  const jumpToSpread = useBookStore((s) => s.jumpToSpread);
  const toggleBookmark = useBookStore((s) => s.toggleBookmarkForCurrentSpread);
  const removeBookmark = useBookStore((s) => s.removeBookmark);
  const addQuote = useBookStore((s) => s.addQuote);
  const removeQuote = useBookStore((s) => s.removeQuote);
  const addNote = useBookStore((s) => s.addNote);
  const removeNote = useBookStore((s) => s.removeNote);
  const removeVocab = useBookStore((s) => s.removeVocab);
  const openDictionary = useBookStore((s) => s.openDictionary);

  const [inBookQuery, setInBookQuery] = useState('');
  const [bookmarkNote, setBookmarkNote] = useState('');
  const [quoteText, setQuoteText] = useState('');
  const [quoteNote, setQuoteNote] = useState('');
  const [marginText, setMarginText] = useState('');

  const book = books.find((b) => b.id === activeBookId) ?? null;

  const toc = useMemo(() => {
    if (!book) return [];
    return book.chapters && book.chapters.length > 0
      ? book.chapters
      : deriveTocFromPages(book.pages);
  }, [book]);

  const searchHits = useMemo(() => {
    const q = inBookQuery.trim().toLowerCase();
    if (!book || q.length < 2) return [];
    const hits: Array<{ pageNumber: number; chapterTitle?: string; snippet: string }> = [];
    for (const page of book.pages) {
      if (
        page.body.toLowerCase().includes(q) ||
        page.chapterTitle?.toLowerCase().includes(q)
      ) {
        hits.push({
          pageNumber: page.pageNumber,
          chapterTitle: page.chapterTitle,
          snippet: formatSnippet(page.body, q),
        });
        if (hits.length >= 40) break;
      }
    }
    return hits;
  }, [book, inBookQuery]);

  if (!tab || !book) return null;

  const bookBookmarks = bookmarks.filter((bm) => bm.bookId === book.id);
  const bookQuotes = quotes.filter((q) => q.bookId === book.id);
  const isCurrentBookmarked = bookBookmarks.some(
    (bm) => bm.spreadIndex === spreadIndex
  );
  const currentPageNum = Math.max(1, Math.min(book.pages.length, spreadIndex + 1));

  // Estimate remaining reading time (~220 words/min)
  const remainingWords = book.pages
    .slice(Math.max(0, currentPageNum - 1))
    .reduce((sum, p) => sum + p.body.split(/\s+/).length, 0);
  const estMinutes = Math.max(1, Math.round(remainingWords / 220));

  const exportNotesMarkdown = () => {
    const lines: string[] = [`# ${book.title} — ${book.author}`, ''];
    if (bookBookmarks.length > 0) {
      lines.push('## Bookmarks');
      bookBookmarks.forEach((b) =>
        lines.push(`- Page ${b.pageNumber}${b.note ? `: ${b.note}` : ''}`)
      );
      lines.push('');
    }
    if (bookQuotes.length > 0) {
      lines.push('## Quotes');
      bookQuotes.forEach((q) => {
        lines.push(`> “${q.text}” (p. ${q.pageNumber})`);
        if (q.note) lines.push(`> *Note: ${q.note}*`);
        lines.push('');
      });
    }
    const bookHighlights = highlights.filter((h) => h.bookId === book.id);
    if (bookHighlights.length > 0) {
      lines.push('## Highlights');
      bookHighlights.forEach((h) => lines.push(`- “${h.text}” (p. ${h.pageNumber})`));
      lines.push('');
    }
    if (vocab.length > 0) {
      lines.push('## Vocabulary');
      vocab.forEach((v) =>
        lines.push(`- **${v.word}** (${v.partOfSpeech ?? 'word'}): ${v.definition}`)
      );
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${book.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-notes.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const tabs: Array<{ id: NonNullable<typeof tab>; label: string; icon: typeof List }> = [
    { id: 'toc', label: 'TOC', icon: List },
    { id: 'bookmarks', label: 'Marks', icon: BookmarkIcon },
    { id: 'search', label: 'Find', icon: Search },
    { id: 'quotes', label: 'Quotes', icon: Quote },
    { id: 'vocab', label: 'Vocab', icon: BookText },
  ];

  return (
    <aside
      className="fixed top-20 right-5 bottom-20 z-40 flex w-[min(360px,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-3xl border border-neutral-200/80 bg-white/95 shadow-2xl backdrop-blur-xl"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between border-b border-neutral-200/70 px-5 py-4">
        <div className="min-w-0">
          <h2 className="truncate font-display-serif text-xl font-medium text-neutral-900">
            {book.title}
          </h2>
          <p className="text-[11px] text-neutral-400">
            Page {currentPageNum} of {book.pages.length} · ~{estMinutes} min left
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={exportNotesMarkdown}
            title="Export notes, quotes & vocab (.md)"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-800"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setTab(null)}
            aria-label="Close reader panel"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-5 gap-1 border-b border-neutral-200/70 bg-neutral-50/70 p-1.5">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex cursor-pointer items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition ${
                active
                  ? 'bg-white text-neutral-900 shadow-xs'
                  : 'text-neutral-500 hover:text-neutral-800'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {tab === 'toc' && (
          <div className="space-y-1.5">
            {toc.length === 0 ? (
              <p className="py-10 text-center text-xs text-neutral-400">
                No chapter headings detected.
              </p>
            ) : (
              toc.map((entry, idx) => {
                const nextStart = toc[idx + 1]?.startPage ?? Infinity;
                const isActive =
                  currentPageNum >= entry.startPage && currentPageNum < nextStart;
                return (
                  <button
                    key={`${entry.title}-${entry.startPage}`}
                    type="button"
                    onClick={() => jumpToPage(entry.startPage)}
                    className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-xs transition ${
                      isActive
                        ? 'bg-neutral-900 text-white'
                        : 'bg-neutral-50/80 text-neutral-800 hover:bg-neutral-100'
                    }`}
                  >
                    <span className="truncate pr-3 font-medium">{entry.title}</span>
                    <span
                      className={`shrink-0 tabular-nums ${
                        isActive ? 'text-white/75' : 'text-neutral-400'
                      }`}
                    >
                      p. {entry.startPage}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        )}

        {tab === 'bookmarks' && (
          <div className="space-y-4">
            <div className="space-y-2 rounded-2xl border border-neutral-200/80 bg-neutral-50/70 p-3">
              <input
                type="text"
                value={bookmarkNote}
                onChange={(e) => setBookmarkNote(e.target.value)}
                placeholder="Optional note for this spread…"
                className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-800 placeholder:text-neutral-400 focus:border-neutral-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  toggleBookmark(bookmarkNote);
                  setBookmarkNote('');
                }}
                className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-neutral-900 py-2 text-xs font-medium text-white transition hover:bg-neutral-800"
              >
                <BookmarkIcon className="h-3.5 w-3.5" />
                <span>
                  {isCurrentBookmarked && !bookmarkNote.trim()
                    ? `Remove Bookmark (p. ${currentPageNum})`
                    : `Pin Bookmark at Page ${currentPageNum}`}
                </span>
              </button>
            </div>

            {bookBookmarks.length === 0 ? (
              <p className="py-8 text-center text-xs text-neutral-400">
                No bookmarks yet in this volume.
              </p>
            ) : (
              <div className="space-y-2">
                {bookBookmarks.map((bm) => (
                  <div
                    key={bm.id}
                    className="flex items-start gap-2 rounded-xl border border-neutral-200/70 bg-white p-3"
                  >
                    <button
                      type="button"
                      onClick={() => jumpToSpread(bm.spreadIndex)}
                      className="min-w-0 flex-1 cursor-pointer text-left"
                    >
                      <p className="text-xs font-semibold text-neutral-900">
                        Page {bm.pageNumber}
                        {bm.chapterTitle ? (
                          <span className="font-normal text-neutral-500">
                            {' '}
                            · {bm.chapterTitle}
                          </span>
                        ) : null}
                      </p>
                      {bm.note && (
                        <p className="mt-1 text-[11px] text-neutral-600">{bm.note}</p>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeBookmark(bm.id)}
                      aria-label="Delete bookmark"
                      className="cursor-pointer rounded-full p-1 text-neutral-400 transition hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'search' && (
          <div className="space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                autoFocus
                value={inBookQuery}
                onChange={(e) => setInBookQuery(e.target.value)}
                placeholder="Search words in this book…"
                className="w-full rounded-full border border-neutral-200 bg-neutral-50 py-2 pr-3 pl-8.5 text-xs text-neutral-800 placeholder:text-neutral-400 focus:border-neutral-400 focus:bg-white focus:outline-none"
              />
            </div>

            {inBookQuery.trim().length < 2 ? (
              <p className="py-10 text-center text-xs text-neutral-400">
                Type at least 2 characters to search pages.
              </p>
            ) : searchHits.length === 0 ? (
              <p className="py-10 text-center text-xs text-neutral-400">
                No matches found for “{inBookQuery}”.
              </p>
            ) : (
              <div className="space-y-2">
                {searchHits.map((hit, idx) => (
                  <button
                    key={`${hit.pageNumber}-${idx}`}
                    type="button"
                    onClick={() => jumpToPage(hit.pageNumber)}
                    className="block w-full cursor-pointer rounded-xl border border-neutral-200/70 bg-white p-3 text-left transition hover:border-neutral-300 hover:bg-neutral-50"
                  >
                    <div className="mb-1 flex items-center justify-between text-[11px]">
                      <span className="truncate font-semibold text-neutral-800">
                        {hit.chapterTitle ?? 'Page'}
                      </span>
                      <span className="shrink-0 tabular-nums text-neutral-400">
                        p. {hit.pageNumber}
                      </span>
                    </div>
                    <p className="font-editorial text-[13px] leading-snug text-neutral-600">
                      {hit.snippet}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'quotes' && (
          <div className="space-y-4">
            <div className="space-y-2 rounded-2xl border border-neutral-200/80 bg-neutral-50/70 p-3">
              <textarea
                rows={3}
                value={quoteText}
                onChange={(e) => setQuoteText(e.target.value)}
                placeholder="Copy or type a passage from this page to pin it…"
                className="w-full resize-none rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-800 placeholder:text-neutral-400 focus:border-neutral-400 focus:outline-none"
              />
              <input
                type="text"
                value={quoteNote}
                onChange={(e) => setQuoteNote(e.target.value)}
                placeholder="Optional reflection or tag…"
                className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-1.5 text-xs text-neutral-800 placeholder:text-neutral-400 focus:border-neutral-400 focus:outline-none"
              />
              <button
                type="button"
                disabled={!quoteText.trim()}
                onClick={() => {
                  addQuote({
                    bookId: book.id,
                    pageNumber: currentPageNum,
                    text: quoteText,
                    note: quoteNote,
                  });
                  setQuoteText('');
                  setQuoteNote('');
                }}
                className="w-full cursor-pointer rounded-full bg-neutral-900 py-2 text-xs font-medium text-white transition hover:bg-neutral-800 disabled:opacity-40"
              >
                Save Quote (p. {currentPageNum})
              </button>
            </div>

            {bookQuotes.length === 0 ? (
              <p className="py-6 text-center text-xs text-neutral-400">
                No quotes saved from this book yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {bookQuotes.map((q) => (
                  <div
                    key={q.id}
                    className="rounded-xl border border-amber-900/12 bg-[#fbf7ef] p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-editorial text-[14px] italic leading-snug text-neutral-800">
                        “{q.text}”
                      </p>
                      <button
                        type="button"
                        onClick={() => removeQuote(q.id)}
                        aria-label="Delete quote"
                        className="shrink-0 cursor-pointer rounded-full p-1 text-neutral-400 transition hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {q.note && (
                      <p className="mt-1.5 text-[11px] text-neutral-600">{q.note}</p>
                    )}
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => jumpToPage(q.pageNumber)}
                        className="cursor-pointer text-[10.5px] font-medium text-amber-900/75 hover:underline"
                      >
                        Jump to p. {q.pageNumber}
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadQuoteCardPng(q, book.author, paperTone)}
                        title="Download shareable PNG quote card"
                        className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-amber-900/15 bg-white/80 px-2.5 py-0.5 text-[10.5px] font-medium text-neutral-700 transition hover:bg-white"
                      >
                        <ImageDown className="h-3 w-3 text-amber-800" />
                        <span>Card PNG</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* In-page Marginalia Sticky Notes */}
            <div className="border-t border-neutral-200/80 pt-3">
              <h4 className="mb-2 text-[11px] font-semibold tracking-wider uppercase text-neutral-500">
                Margin Notes (p. {currentPageNum})
              </h4>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={marginText}
                  onChange={(e) => setMarginText(e.target.value)}
                  placeholder="Jot a quick note for this page…"
                  className="flex-1 rounded-xl border border-neutral-200 bg-white px-3 py-1.5 text-xs focus:border-neutral-400 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={!marginText.trim()}
                  onClick={() => {
                    addNote({
                      bookId: book.id,
                      pageNumber: currentPageNum,
                      text: marginText,
                    });
                    setMarginText('');
                  }}
                  className="cursor-pointer rounded-xl bg-amber-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-900 disabled:opacity-40"
                >
                  Pin
                </button>
              </div>
              {notes.filter((n) => n.bookId === book.id).length > 0 && (
                <div className="mt-2.5 space-y-1.5">
                  {notes
                    .filter((n) => n.bookId === book.id)
                    .map((n) => (
                      <div
                        key={n.id}
                        className="flex items-start justify-between gap-2 rounded-xl border border-amber-300/40 bg-amber-50/75 px-3 py-2 text-xs"
                      >
                        <div>
                          <p className="text-neutral-800">{n.text}</p>
                          <button
                            type="button"
                            onClick={() => jumpToPage(n.pageNumber)}
                            className="mt-0.5 cursor-pointer text-[10px] font-medium text-amber-800 hover:underline"
                          >
                            p. {n.pageNumber}
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeNote(n.id)}
                          aria-label="Delete margin note"
                          className="cursor-pointer rounded-full p-0.5 text-neutral-400 hover:text-red-600"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'vocab' && (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => openDictionary('', currentPageNum)}
              className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-neutral-900 py-2 text-xs font-medium text-white hover:bg-neutral-800"
            >
              <BookText className="h-3.5 w-3.5" />
              <span>Look Up Any Word</span>
            </button>

            {vocab.length === 0 ? (
              <p className="py-8 text-center text-xs text-neutral-400">
                Save words from the Dictionary popup to build your personal vocabulary list.
              </p>
            ) : (
              <div className="space-y-2">
                {vocab.map((v) => (
                  <div
                    key={v.id}
                    className="rounded-xl border border-neutral-200/70 bg-white p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-display-serif text-base font-semibold text-neutral-900">
                          {v.word}{' '}
                          {v.partOfSpeech && (
                            <span className="font-sans text-[10px] font-medium uppercase text-amber-800">
                              {v.partOfSpeech}
                            </span>
                          )}
                        </p>
                        {v.phonetic && (
                          <p className="text-[10.5px] text-neutral-400">{v.phonetic}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeVocab(v.id)}
                        aria-label="Remove word"
                        className="cursor-pointer rounded-full p-1 text-neutral-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="mt-1 font-editorial text-[13.5px] leading-snug text-neutral-700">
                      {v.definition}
                    </p>
                    <p className="mt-1 text-[10px] text-neutral-400">
                      {v.bookTitle} · p. {v.pageNumber}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
