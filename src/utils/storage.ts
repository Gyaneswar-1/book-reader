import type {
  Book,
  Bookmark,
  BookProgress,
  HighlightEntry,
  MarginaliaNote,
  ReaderSettings,
  ReadingStats,
  SavedQuote,
  VocabEntry,
} from '../types/book';

const SETTINGS_KEY = 'atelier_shelf_settings_v1';
const PROGRESS_KEY = 'atelier_shelf_progress_v1';
const BOOKMARKS_KEY = 'atelier_shelf_bookmarks_v1';
const QUOTES_KEY = 'atelier_shelf_quotes_v1';
const VOCAB_KEY = 'atelier_shelf_vocab_v1';
const HIGHLIGHTS_KEY = 'atelier_shelf_highlights_v1';
const NOTES_KEY = 'atelier_shelf_notes_v1';
const ORDER_KEY = 'atelier_shelf_order_v1';
const DELETED_KEY = 'atelier_shelf_deleted_v1';
const VIEW_MODE_KEY = 'atelier_shelf_view_mode_v1';
const STATS_KEY = 'atelier_shelf_stats_v1';

const DB_NAME = 'atelier_shelf_db';
const DB_VERSION = 1;
const BOOKS_STORE = 'books';

// ---- localStorage helpers (safe in private mode / quota errors) ----

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private browsing restrictions
  }
}

export function loadPersistedSettings(): Partial<ReaderSettings> {
  return readJson<Partial<ReaderSettings>>(SETTINGS_KEY, {});
}

export function savePersistedSettings(settings: ReaderSettings): void {
  writeJson(SETTINGS_KEY, settings);
}

export function loadPersistedProgress(): Record<string, BookProgress> {
  return readJson<Record<string, BookProgress>>(PROGRESS_KEY, {});
}

export function savePersistedProgress(progress: Record<string, BookProgress>): void {
  writeJson(PROGRESS_KEY, progress);
}

export function loadPersistedBookmarks(): Bookmark[] {
  return readJson<Bookmark[]>(BOOKMARKS_KEY, []);
}

export function savePersistedBookmarks(bookmarks: Bookmark[]): void {
  writeJson(BOOKMARKS_KEY, bookmarks);
}

export function loadPersistedQuotes(): SavedQuote[] {
  return readJson<SavedQuote[]>(QUOTES_KEY, []);
}

export function savePersistedQuotes(quotes: SavedQuote[]): void {
  writeJson(QUOTES_KEY, quotes);
}

export function loadPersistedVocab(): VocabEntry[] {
  return readJson<VocabEntry[]>(VOCAB_KEY, []);
}

export function savePersistedVocab(vocab: VocabEntry[]): void {
  writeJson(VOCAB_KEY, vocab);
}

export function loadPersistedHighlights(): HighlightEntry[] {
  return readJson<HighlightEntry[]>(HIGHLIGHTS_KEY, []);
}

export function savePersistedHighlights(highlights: HighlightEntry[]): void {
  writeJson(HIGHLIGHTS_KEY, highlights);
}

export function loadPersistedNotes(): MarginaliaNote[] {
  return readJson<MarginaliaNote[]>(NOTES_KEY, []);
}

export function savePersistedNotes(notes: MarginaliaNote[]): void {
  writeJson(NOTES_KEY, notes);
}

export function loadPersistedOrder(): string[] {
  return readJson<string[]>(ORDER_KEY, []);
}

export function savePersistedOrder(order: string[]): void {
  writeJson(ORDER_KEY, order);
}

export function loadDeletedSampleIds(): string[] {
  return readJson<string[]>(DELETED_KEY, []);
}

export function saveDeletedSampleIds(ids: string[]): void {
  writeJson(DELETED_KEY, ids);
}

export function loadViewMode(): '3d' | '2d' {
  const mode = readJson<string>(VIEW_MODE_KEY, '3d');
  return mode === '2d' ? '2d' : '3d';
}

export function saveViewMode(mode: '3d' | '2d'): void {
  writeJson(VIEW_MODE_KEY, mode);
}

export function getTodayDateStr(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getDefaultReadingStats(): ReadingStats {
  const today = getTodayDateStr();
  return {
    streakDays: 0,
    lastReadDate: '',
    todayDate: today,
    todaySeconds: 0,
    dailyGoalMinutes: 20,
  };
}

export function loadPersistedStats(): ReadingStats {
  const saved = readJson<Partial<ReadingStats>>(STATS_KEY, {});
  const base = getDefaultReadingStats();
  const merged = { ...base, ...saved };
  if (merged.todayDate !== base.todayDate) {
    merged.todayDate = base.todayDate;
    merged.todaySeconds = 0;
  }
  return merged;
}

export function savePersistedStats(stats: ReadingStats): void {
  writeJson(STATS_KEY, stats);
}

export interface LibraryBackupPayload {
  version: 1;
  exportedAt: string;
  books: Book[];
  order: string[];
  deletedSampleIds: string[];
  settings: ReaderSettings;
  progress: Record<string, BookProgress>;
  bookmarks: Bookmark[];
  quotes: SavedQuote[];
  vocab: VocabEntry[];
  highlights: HighlightEntry[];
  stats: ReadingStats;
}

export function exportVocabAnkiTsv(vocab: VocabEntry[]): void {
  const esc = (s: string) => s.replace(/\t|\r?\n/g, ' ').trim();
  const rows = vocab.map((v) => {
    const front = `${esc(v.word)}${v.phonetic ? ` (${esc(v.phonetic)})` : ''}`;
    const back = `${v.partOfSpeech ? `[${esc(v.partOfSpeech)}] ` : ''}${esc(v.definition)}${
      v.example ? ` — “${esc(v.example)}”` : ''
    }`;
    return `${front}\t${back}\t${esc(v.bookTitle)}`;
  });
  const blob = new Blob([rows.join('\n')], { type: 'text/tab-separated-values;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'atelier-vocab-anki.tsv';
  a.click();
  URL.revokeObjectURL(url);
}

// ---- IndexedDB helpers for full books, EPUB text, & cover data URLs ----

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(BOOKS_STORE)) {
          db.createObjectStore(BOOKS_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

export async function loadPersistedBooks(): Promise<Book[]> {
  const db = await openDb();
  if (!db) return [];

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(BOOKS_STORE, 'readonly');
      const store = tx.objectStore(BOOKS_STORE);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as Book[]) ?? []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function savePersistedBook(book: Book): Promise<void> {
  const db = await openDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(BOOKS_STORE, 'readwrite');
      tx.objectStore(BOOKS_STORE).put(book);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function deletePersistedBook(bookId: string): Promise<void> {
  const db = await openDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(BOOKS_STORE, 'readwrite');
      tx.objectStore(BOOKS_STORE).delete(bookId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function saveAllPersistedBooks(books: Book[]): Promise<void> {
  const db = await openDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(BOOKS_STORE, 'readwrite');
      const store = tx.objectStore(BOOKS_STORE);
      for (const book of books) {
        store.put(book);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
