import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  FilePlus2,
  Flame,
  GripVertical,
  Image as ImageIcon,
  Pencil,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { useBookStore } from '../../store/useBookStore';
import type { Book, BookCollection } from '../../types/book';
import { parseBookFile } from '../../utils/epubParser';
import { exportVocabAnkiTsv } from '../../utils/storage';
import { getContrastPalette } from '../../utils/textures';

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ${mins % 60}m`;
}

type FilterMode = 'all' | BookCollection;

export function LibraryModal() {
  const open = useBookStore((s) => s.libraryModalOpen);
  const setOpen = useBookStore((s) => s.setLibraryModalOpen);
  const books = useBookStore((s) => s.books);
  const progress = useBookStore((s) => s.progress);
  const bookmarks = useBookStore((s) => s.bookmarks);
  const quotes = useBookStore((s) => s.quotes);
  const vocab = useBookStore((s) => s.vocab);
  const stats = useBookStore((s) => s.stats);
  const sessionSeconds = useBookStore((s) => s.sessionSeconds);
  const settings = useBookStore((s) => s.settings);

  const openBook = useBookStore((s) => s.openBook);
  const deleteBook = useBookStore((s) => s.deleteBook);
  const reorderBook = useBookStore((s) => s.reorderBook);
  const moveBookToIndex = useBookStore((s) => s.moveBookToIndex);
  const setBookCollection = useBookStore((s) => s.setBookCollection);
  const updateDailyGoal = useBookStore((s) => s.updateDailyGoal);
  const exportLibraryBackup = useBookStore((s) => s.exportLibraryBackup);
  const importLibraryBackup = useBookStore((s) => s.importLibraryBackup);
  const updateBookMetadata = useBookStore((s) => s.updateBookMetadata);
  const pairBookManuscript = useBookStore((s) => s.pairBookManuscript);
  const setSearchModalOpen = useBookStore((s) => s.setSearchModalOpen);
  const setSearchQuery = useBookStore((s) => s.setSearchQuery);
  const pushToast = useBookStore((s) => s.pushToast);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftAuthor, setDraftAuthor] = useState('');
  const [draftYear, setDraftYear] = useState('');
  const [draftColor, setDraftColor] = useState('#3b4c5e');
  const [pairingId, setPairingId] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterMode>('all');
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);

  const pairInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const totalSeconds = Object.values(progress).reduce(
    (sum, p) => sum + (p.secondsRead || 0),
    0
  );
  const finishedCount = books.filter((b) => {
    const p = progress[b.id];
    const pct = p && b.pages.length > 0 ? p.pagesRead / b.pages.length : 0;
    return b.collection === 'finished' || pct >= 0.98;
  }).length;
  const todayMins = Math.floor(stats.todaySeconds / 60);
  const goalPct = Math.min(100, Math.round((todayMins / Math.max(1, stats.dailyGoalMinutes)) * 100));

  const getEffectiveStatus = (book: Book): BookCollection => {
    if (book.collection) return book.collection;
    const p = progress[book.id];
    if (!p || p.pagesRead <= 1) return 'unread';
    if (book.pages.length > 0 && p.pagesRead / book.pages.length >= 0.98) return 'finished';
    return 'reading';
  };

  const indexedBooks = books.map((book, index) => ({ book, index }));
  const filteredBooks =
    filter === 'all'
      ? indexedBooks
      : indexedBooks.filter(({ book }) =>
          filter === 'favorites'
            ? book.collection === 'favorites'
            : getEffectiveStatus(book) === filter
        );

  const startEdit = (book: Book) => {
    setEditingId(book.id);
    setDraftTitle(book.title);
    setDraftAuthor(book.author);
    setDraftYear(book.year ?? '');
    setDraftColor(book.spineColor);
  };

  const saveEdit = () => {
    if (!editingId || !draftTitle.trim()) return;
    const palette = getContrastPalette(draftColor);
    updateBookMetadata(editingId, {
      title: draftTitle.trim(),
      author: draftAuthor.trim() || 'Unknown Author',
      year: draftYear.trim() || undefined,
      spineColor: palette.spineColor,
      textColor: palette.textColor,
      accentColor: palette.accentColor,
    });
    setEditingId(null);
    pushToast('Updated book details', 'success');
  };

  const handlePairFile = async (file: File) => {
    if (!pairingId) return;
    const targetId = pairingId;
    setPairingId(null);
    try {
      const parsed = await parseBookFile(file, undefined, settings.fontScale);
      if (parsed.book.rawChapters?.length) {
        pairBookManuscript(targetId, {
          rawChapters: parsed.book.rawChapters,
          description: parsed.book.description,
          year: parsed.book.year,
        });
        pushToast(
          `Paired ${parsed.pageCount} pages from “${file.name}”`,
          'success'
        );
      }
    } catch {
      pushToast('Could not parse that file. Use .epub, .pdf, .txt, or .md.', 'error');
    }
  };

  const exportAllMarkdown = () => {
    const lines = ['# Atelier Shelf — Reading Notes & Vocabulary', ''];
    if (quotes.length > 0) {
      lines.push('## Saved Quotes');
      quotes.forEach((q) => {
        lines.push(`> “${q.text}” — *${q.bookTitle}*, p. ${q.pageNumber}`);
        if (q.note) lines.push(`> Note: ${q.note}`);
        lines.push('');
      });
    }
    if (bookmarks.length > 0) {
      lines.push('## Bookmarks');
      bookmarks.forEach((b) => {
        const title = books.find((bk) => bk.id === b.bookId)?.title ?? b.bookId;
        lines.push(`- **${title}**, p. ${b.pageNumber}${b.note ? ` — ${b.note}` : ''}`);
      });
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
    a.download = 'atelier-shelf-notes.md';
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Exported all reading notes (.md)', 'success');
  };

  const filterChips: Array<{ id: FilterMode; label: string }> = [
    { id: 'all', label: `All (${books.length})` },
    { id: 'reading', label: 'Reading' },
    { id: 'favorites', label: 'Favorites' },
    { id: 'finished', label: 'Finished' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-4 backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        className="flex max-h-[86vh] w-full max-w-2xl flex-col rounded-3xl border border-neutral-200/80 bg-white/95 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3.5 flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display-serif text-2xl font-medium text-neutral-900">
              Shelf Manager
            </h2>
            <p className="mt-0.5 text-xs text-neutral-500">
              Drag rows to reorder spines, filter collections, pair manuscripts, or back up your library.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close shelf manager"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Reading stats, daily streak & goal bar */}
        <div className="mb-3 rounded-2xl bg-neutral-50/90 p-3.5 text-xs text-neutral-600">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 font-medium text-neutral-800">
              <Flame className="h-3.5 w-3.5 text-amber-600" />
              <strong className="text-neutral-900">{stats.streakDays}</strong> day streak
            </span>
            <span className="text-neutral-300">·</span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-amber-700" />
              Total: <strong className="text-neutral-900">{formatDuration(totalSeconds)}</strong>
            </span>
            <span className="text-neutral-300">·</span>
            <span>
              Finished: <strong className="text-neutral-900">{finishedCount}</strong>
            </span>
            {sessionSeconds > 0 && (
              <>
                <span className="text-neutral-300">·</span>
                <span>Session: {formatDuration(sessionSeconds)}</span>
              </>
            )}
          </div>
          <div className="mt-2.5 flex items-center gap-3">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-200/80">
              <div
                className="h-full rounded-full bg-amber-700 transition-all duration-300"
                style={{ width: `${goalPct}%` }}
              />
            </div>
            <span className="shrink-0 text-[10.5px] font-medium tabular-nums text-neutral-600">
              Today {todayMins}/{stats.dailyGoalMinutes}m ({goalPct}%)
            </span>
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => updateDailyGoal(stats.dailyGoalMinutes - 5)}
                title="Decrease daily goal"
                className="h-5 w-5 cursor-pointer rounded-full border border-neutral-200 bg-white text-[11px] leading-none hover:bg-neutral-100"
              >
                -
              </button>
              <button
                type="button"
                onClick={() => updateDailyGoal(stats.dailyGoalMinutes + 5)}
                title="Increase daily goal"
                className="h-5 w-5 cursor-pointer rounded-full border border-neutral-200 bg-white text-[11px] leading-none hover:bg-neutral-100"
              >
                +
              </button>
            </div>
          </div>

          {/* 12-week compact reading activity heat map */}
          <div className="mt-3 flex items-center gap-1 overflow-x-auto pb-0.5">
            {Array.from({ length: 56 }, (_, i) => {
              const d = new Date();
              d.setDate(d.getDate() - (55 - i));
              const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
              const secs = stats.dailyHistory?.[key] ?? (key === stats.todayDate ? stats.todaySeconds : 0);
              const mins = Math.round(secs / 60);
              const level =
                mins === 0 ? 'bg-neutral-200/75' : mins < 5 ? 'bg-amber-200' : mins < 15 ? 'bg-amber-400' : 'bg-amber-700';
              return (
                <span
                  key={key}
                  title={`${key}: ${mins} min`}
                  className={`h-2.5 w-2.5 shrink-0 rounded-[2px] ${level}`}
                />
              );
            })}
          </div>
        </div>

        {/* Filter chips + backup/export actions */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {filterChips.map((chip) => {
              const active = filter === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setFilter(chip.id)}
                  className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-medium transition ${
                    active
                      ? 'bg-neutral-900 text-white'
                      : 'border border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={exportAllMarkdown}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-[10.5px] font-medium text-neutral-700 hover:bg-neutral-100"
            >
              <Download className="h-3 w-3" />
              <span>Notes .md</span>
            </button>
            {vocab.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  exportVocabAnkiTsv(vocab);
                  pushToast('Exported vocabulary flashcards (.tsv for Anki)', 'success');
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-[10.5px] font-medium text-neutral-700 hover:bg-neutral-100"
              >
                <Download className="h-3 w-3" />
                <span>Anki .tsv</span>
              </button>
            )}
            <button
              type="button"
              onClick={exportLibraryBackup}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-[10.5px] font-medium text-neutral-700 hover:bg-neutral-100"
            >
              <Download className="h-3 w-3" />
              <span>Backup</span>
            </button>
            <button
              type="button"
              onClick={() => backupInputRef.current?.click()}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-[10.5px] font-medium text-neutral-700 hover:bg-neutral-100"
            >
              <Upload className="h-3 w-3" />
              <span>Restore</span>
            </button>
          </div>
        </div>

        <input
          ref={pairInputRef}
          type="file"
          accept=".epub,.pdf,.txt,.md,application/epub+zip,application/pdf,text/plain,text/markdown"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handlePairFile(file);
            e.target.value = '';
          }}
        />
        <input
          ref={backupInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void importLibraryBackup(file);
            e.target.value = '';
          }}
        />

        <div className="flex-1 space-y-2 overflow-y-auto pr-1">
          {filteredBooks.length === 0 ? (
            <p className="py-10 text-center text-xs text-neutral-400">
              No volumes in this collection yet.
            </p>
          ) : (
            filteredBooks.map(({ book, index: idx }) => {
              const p = progress[book.id];
              const pct =
                p && book.pages.length > 0
                  ? Math.min(100, Math.round((p.pagesRead / book.pages.length) * 100))
                  : 0;
              const isEditing = editingId === book.id;
              const isFav = book.collection === 'favorites';
              const isDone = book.collection === 'finished' || pct >= 98;

              return (
                <div
                  key={book.id}
                  draggable={filter === 'all' && !isEditing}
                  onDragStart={() => setDragIdx(idx)}
                  onDragOver={(e) => {
                    if (filter !== 'all' || dragIdx === null) return;
                    e.preventDefault();
                    setOverIdx(idx);
                  }}
                  onDrop={() => {
                    if (filter === 'all' && dragIdx !== null && dragIdx !== idx) {
                      moveBookToIndex(dragIdx, idx);
                    }
                    setDragIdx(null);
                    setOverIdx(null);
                  }}
                  onDragEnd={() => {
                    setDragIdx(null);
                    setOverIdx(null);
                  }}
                  className={`rounded-2xl border bg-white p-3 transition ${
                    overIdx === idx && dragIdx !== idx
                      ? 'border-amber-600 ring-1 ring-amber-600/30'
                      : 'border-neutral-200/80 hover:border-neutral-300'
                  } ${dragIdx === idx ? 'opacity-50' : 'opacity-100'}`}
                >
                  {isEditing ? (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <input
                          type="text"
                          value={draftTitle}
                          onChange={(e) => setDraftTitle(e.target.value)}
                          placeholder="Title"
                          className="rounded-xl border border-neutral-200 px-3 py-1.5 text-xs focus:border-neutral-400 focus:outline-none"
                        />
                        <input
                          type="text"
                          value={draftAuthor}
                          onChange={(e) => setDraftAuthor(e.target.value)}
                          placeholder="Author"
                          className="rounded-xl border border-neutral-200 px-3 py-1.5 text-xs focus:border-neutral-400 focus:outline-none"
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        <input
                          type="text"
                          value={draftYear}
                          onChange={(e) => setDraftYear(e.target.value)}
                          placeholder="Year"
                          className="w-24 rounded-xl border border-neutral-200 px-3 py-1.5 text-xs focus:border-neutral-400 focus:outline-none"
                        />
                        <label className="flex items-center gap-2 text-xs text-neutral-600">
                          <span>Spine</span>
                          <input
                            type="color"
                            value={draftColor}
                            onChange={(e) => setDraftColor(e.target.value)}
                            className="h-7 w-9 cursor-pointer rounded border border-neutral-200 bg-transparent"
                          />
                        </label>
                        <div className="ml-auto flex gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="cursor-pointer rounded-full border border-neutral-200 px-3 py-1 text-xs text-neutral-600 hover:bg-neutral-50"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={saveEdit}
                            className="cursor-pointer rounded-full bg-neutral-900 px-3.5 py-1 text-xs font-medium text-white hover:bg-neutral-800"
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2.5">
                      {filter === 'all' && (
                        <GripVertical
                          className="h-4 w-4 shrink-0 cursor-grab text-neutral-300 active:cursor-grabbing"
                          aria-label="Drag to reorder"
                        />
                      )}
                      <div
                        className="h-11 w-3 shrink-0 rounded-sm shadow-inner"
                        style={{ backgroundColor: book.spineColor }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="truncate font-display-serif text-base font-medium text-neutral-900">
                            {book.title}
                          </p>
                          <span className="shrink-0 rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-medium uppercase text-neutral-500">
                            Bay {(book.bayIndex ?? 0) + 1}
                          </span>
                        </div>
                        <p className="truncate text-[11px] text-neutral-500">
                          {book.author} · {book.pages.length} pp.
                          {pct > 0 ? ` · ${pct}% read` : ''}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            setBookCollection(book.id, isFav ? undefined : 'favorites')
                          }
                          title={isFav ? 'Remove from favorites' : 'Mark favorite'}
                          className={`cursor-pointer rounded-full p-1.5 hover:bg-neutral-100 ${
                            isFav ? 'text-amber-500' : 'text-neutral-300 hover:text-amber-500'
                          }`}
                        >
                          <Star className={`h-3.5 w-3.5 ${isFav ? 'fill-current' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setBookCollection(
                              book.id,
                              book.collection === 'finished' ? undefined : 'finished'
                            )
                          }
                          title={isDone ? 'Finished' : 'Mark as finished'}
                          className={`cursor-pointer rounded-full p-1.5 hover:bg-neutral-100 ${
                            isDone ? 'text-emerald-600' : 'text-neutral-300 hover:text-emerald-600'
                          }`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => reorderBook(book.id, 'up')}
                          title="Move left on shelf"
                          className="cursor-pointer rounded-full p-1.5 text-neutral-500 hover:bg-neutral-100 disabled:opacity-25"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === books.length - 1}
                          onClick={() => reorderBook(book.id, 'down')}
                          title="Move right on shelf"
                          className="cursor-pointer rounded-full p-1.5 text-neutral-500 hover:bg-neutral-100 disabled:opacity-25"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOpen(false);
                            openBook(book.id);
                          }}
                          title="Open & read"
                          className="cursor-pointer rounded-full p-1.5 text-neutral-600 hover:bg-neutral-100"
                        >
                          <BookOpen className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPairingId(book.id);
                            pairInputRef.current?.click();
                          }}
                          title="Pair .epub / .pdf / .txt / .md manuscript"
                          className="cursor-pointer rounded-full p-1.5 text-neutral-600 hover:bg-neutral-100"
                        >
                          <FilePlus2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOpen(false);
                            setSearchQuery(book.title);
                            setSearchModalOpen(true, book.id);
                          }}
                          title="Find cover art"
                          className="cursor-pointer rounded-full p-1.5 text-neutral-600 hover:bg-neutral-100"
                        >
                          <ImageIcon className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(book)}
                          title="Edit details"
                          className="cursor-pointer rounded-full p-1.5 text-neutral-600 hover:bg-neutral-100"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteBook(book.id)}
                          title="Delete from shelf"
                          className="cursor-pointer rounded-full p-1.5 text-neutral-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
