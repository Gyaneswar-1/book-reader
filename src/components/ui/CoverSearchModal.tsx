import { Loader2, Plus, Search, Sparkles, X } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { useBookStore } from '../../store/useBookStore';
import type { CoverSearchResult } from '../../types/book';
import { resolveCoverPalette, searchBookCovers } from '../../utils/coverSearch';
import { paginateChaptersWithToc } from '../../utils/pagination';

export function CoverSearchModal() {
  const open = useBookStore((s) => s.searchModalOpen);
  const searchQuery = useBookStore((s) => s.searchQuery);
  const coverTargetBookId = useBookStore((s) => s.coverTargetBookId);
  const books = useBookStore((s) => s.books);

  const setSearchModalOpen = useBookStore((s) => s.setSearchModalOpen);
  const setSearchQuery = useBookStore((s) => s.setSearchQuery);
  const updateBookCover = useBookStore((s) => s.updateBookCover);
  const addBook = useBookStore((s) => s.addBook);
  const pushToast = useBookStore((s) => s.pushToast);

  const [results, setResults] = useState<CoverSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [selectedTargetId, setSelectedTargetId] = useState<string>('');
  const [hasSearched, setHasSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setSelectedTargetId(coverTargetBookId ?? '');
    if (searchQuery.trim()) {
      setLoading(true);
      setError(null);
      setHasSearched(true);
      searchBookCovers(searchQuery.trim())
        .then((items) => {
          if (!cancelled) setResults(items);
        })
        .catch(() => {
          if (!cancelled) {
            setError('Could not reach book cover APIs. Please check your network connection.');
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, coverTargetBookId]);

  if (!open) return null;

  const runSearch = async (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) return;
    setLoading(true);
    setError(null);
    setHasSearched(true);
    try {
      const items = await searchBookCovers(trimmed);
      setResults(items);
    } catch {
      setError('Could not reach book cover APIs. Please check your network connection.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runSearch(searchQuery);
  };

  const handleClose = () => {
    setSearchModalOpen(false, null);
  };

  const handleApplyCover = async (item: CoverSearchResult, targetId: string) => {
    setApplyingId(item.id);
    try {
      const palette = await resolveCoverPalette(item.coverUrl);
      updateBookCover(targetId, {
        coverImageUrl: item.coverUrl,
        spineColor: palette.spineColor,
        textColor: palette.textColor,
        accentColor: palette.accentColor,
        isbn: item.isbn,
      });
      const targetBook = books.find((b) => b.id === targetId);
      pushToast(
        `Applied cover & matched spine to “${targetBook?.title ?? 'book'}”`,
        'success'
      );
      handleClose();
    } finally {
      setApplyingId(null);
    }
  };

  const handleAddToShelf = async (item: CoverSearchResult) => {
    setApplyingId(item.id);
    try {
      const palette = await resolveCoverPalette(item.coverUrl);
      const introText = item.description
        ? item.description.replace(/<[^>]+>/g, '').trim()
        : `Edition added from ${
            item.source === 'google' ? 'Google Books' : 'Open Library'
          }. Upload an .epub file to pair the full manuscript with this cover artwork.`;

      const rawChapters = [
        {
          title: item.title,
          content: `${introText}\n\nAuthor: ${item.author}${
            item.publishedYear ? `\nPublished: ${item.publishedYear}` : ''
          }${item.isbn ? `\nISBN: ${item.isbn}` : ''}`,
        },
      ];
      const { pages, chapters } = paginateChaptersWithToc(
        rawChapters,
        useBookStore.getState().settings.fontScale
      );

      addBook({
        id: `web-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: item.title,
        author: item.author,
        year: item.publishedYear,
        isbn: item.isbn,
        description: item.description,
        coverImageUrl: item.coverUrl,
        spineColor: palette.spineColor,
        textColor: palette.textColor,
        accentColor: palette.accentColor,
        height: 0.8 + (item.title.length % 6) * 0.018,
        thickness: 0.19,
        depth: 0.56,
        pages,
        chapters,
        rawChapters,
        source: 'web',
      });

      pushToast(`Added “${item.title}” to the bookshelf`, 'success');
      handleClose();
    } finally {
      setApplyingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/22 p-4 backdrop-blur-sm"
      onClick={handleClose}
    >
      <div
        className="flex max-h-[84vh] w-full max-w-2xl flex-col rounded-3xl border border-neutral-200/80 bg-white/95 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display-serif text-2xl font-medium text-neutral-900">
              Search Book Covers &amp; Metadata
            </h2>
            <p className="mt-0.5 text-xs text-neutral-500">
              Powered by Google Books &amp; Open Library. Automatically extracts the cover&rsquo;s dominant color for a matching spine.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close cover search"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mb-3 flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Title, author, or ISBN…"
              autoFocus
              className="h-10 w-full rounded-full border border-neutral-200 bg-neutral-50/70 pr-4 pl-10 text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-400 focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !searchQuery.trim()}
            className="flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full bg-neutral-900 px-5 text-xs font-medium text-white transition hover:bg-neutral-800 disabled:opacity-40"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Search className="h-3.5 w-3.5" />
            )}
            <span>Search</span>
          </button>
        </form>

        {/* Optional target book selector so users can restyle any shelf volume */}
        <div className="mb-4 flex items-center gap-2.5 rounded-2xl bg-neutral-50/80 px-3.5 py-2 text-xs text-neutral-600">
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-700" />
          <label htmlFor="target-book-select" className="shrink-0 font-medium">
            Action:
          </label>
          <select
            id="target-book-select"
            value={selectedTargetId}
            onChange={(e) => setSelectedTargetId(e.target.value)}
            className="min-w-0 flex-1 bg-transparent text-xs font-medium text-neutral-800 focus:outline-none"
          >
            <option value="">Add result as a new book on shelf</option>
            {books.map((book) => (
              <option key={book.id} value={book.id}>
                Apply cover &amp; spine color to “{book.title}”
              </option>
            ))}
          </select>
        </div>

        {/* Results */}
        <div className="flex-1 overflow-y-auto pr-1">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-16 text-neutral-400">
              <Loader2 className="mb-2 h-6 w-6 animate-spin text-neutral-500" />
              <p className="text-xs">Searching Google Books &amp; Open Library…</p>
            </div>
          ) : error ? (
            <div className="rounded-2xl bg-red-50 p-4 text-center text-xs text-red-700">
              {error}
            </div>
          ) : results.length === 0 ? (
            <div className="py-16 text-center text-xs text-neutral-400">
              {hasSearched
                ? 'No cover matches found. Try another title, author, or ISBN.'
                : 'Search for a book above to fetch real cover art and generate a matching cloth spine.'}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
              {results.map((item) => {
                const busy = applyingId === item.id;
                return (
                  <div
                    key={item.id}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-neutral-200/80 bg-white p-2.5 transition hover:border-neutral-300 hover:shadow-md"
                  >
                    <div className="relative mb-2.5 aspect-[2/3] w-full overflow-hidden rounded-xl bg-neutral-100">
                      <img
                        src={item.thumbnailUrl || item.coverUrl}
                        alt={item.title}
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                      />
                      <span className="absolute right-1.5 bottom-1.5 rounded-full bg-black/55 px-2 py-0.5 text-[9px] font-medium tracking-wide text-white uppercase backdrop-blur-xs">
                        {item.source === 'google' ? 'Google' : 'OpenLib'}
                      </span>
                    </div>

                    <h3 className="line-clamp-2 font-display-serif text-sm font-medium leading-tight text-neutral-900">
                      {item.title}
                    </h3>
                    <p className="mt-0.5 mb-2.5 line-clamp-1 text-[11px] text-neutral-500">
                      {item.author}
                      {item.publishedYear ? ` · ${item.publishedYear}` : ''}
                    </p>

                    <button
                      type="button"
                      disabled={busy || applyingId !== null}
                      onClick={() =>
                        selectedTargetId
                          ? void handleApplyCover(item, selectedTargetId)
                          : void handleAddToShelf(item)
                      }
                      className="mt-auto flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-neutral-900 px-3 py-1.5 text-[11px] font-medium text-white transition hover:bg-neutral-800 disabled:opacity-45"
                    >
                      {busy ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : selectedTargetId ? (
                        <Sparkles className="h-3 w-3" />
                      ) : (
                        <Plus className="h-3 w-3" />
                      )}
                      <span>{selectedTargetId ? 'Apply Cover' : 'Add to Shelf'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
