import { create } from 'zustand';
import { INITIAL_BOOKS } from '../data/sampleBooks';
import type {
  AmbientMix,
  Book,
  BookCollection,
  Bookmark,
  BookProgress,
  ChapterContent,
  CustomAudioItem,
  HighlightEntry,
  LightingMood,
  MarginaliaNote,
  ReaderPhase,
  ReaderSettings,
  ReadingStats,
  SavedQuote,
  ToastMessage,
  VinylTrackId,
  VocabEntry,
} from '../types/book';
import {
  clearCustomAudioFile,
  loadCustomAudioFile,
  playTimerChimeSound,
  setAmbientMix,
  setAmbientSoundscape,
  setCustomAudioPlaying,
  setCustomAudioVolume,
  setVinylPlayerAudio,
  VINYL_TRACKS,
} from '../utils/audio';
import {
  computeNextSlotPosition,
  layoutBooksAcrossBays,
  paginateChaptersWithToc,
} from '../utils/pagination';
import {
  deletePersistedBook,
  getDefaultReadingStats,
  getTodayDateStr,
  type LibraryBackupPayload,
  loadDeletedSampleIds,
  loadPersistedBookmarks,
  loadPersistedBooks,
  loadPersistedHighlights,
  loadPersistedNotes,
  loadPersistedOrder,
  loadPersistedProgress,
  loadPersistedQuotes,
  loadPersistedSettings,
  loadPersistedStats,
  loadPersistedVocab,
  loadViewMode,
  saveAllPersistedBooks,
  saveDeletedSampleIds,
  savePersistedBook,
  savePersistedBookmarks,
  savePersistedHighlights,
  savePersistedNotes,
  savePersistedOrder,
  savePersistedProgress,
  savePersistedQuotes,
  savePersistedSettings,
  savePersistedStats,
  savePersistedVocab,
  saveViewMode,
} from '../utils/storage';

export function getAutoLightingMood(): LightingMood {
  const hr = new Date().getHours();
  if (hr >= 6 && hr < 15) return 'daylight';
  if (hr >= 15 && hr < 19) return 'warm';
  return 'evening';
}
import { speakTextAloud, stopReadingAloud } from '../utils/tts';

export const FRONT_COVER_SPREAD = -2;

export function getMaxContentSpread(totalPages: number): number {
  return Math.max(0, Math.floor((totalPages - 1) / 2) * 2);
}

export function getBackCoverSpread(totalPages: number): number {
  return getMaxContentSpread(totalPages) + 2;
}

export type ReaderDrawerTab = 'toc' | 'bookmarks' | 'search' | 'quotes' | 'vocab' | null;

export interface DictionaryRequest {
  word: string;
  pageNumber: number;
}

export interface FlipCommand {
  direction: 'next' | 'prev';
  cornerBias: number;
  id: number;
}

const DEFAULT_SETTINGS: ReaderSettings = {
  soundEnabled: true,
  flipSpeed: 0.62,
  fontScale: 'editorial',
  fontFamily: 'garamond',
  paperTone: 'cream',
  lightingMood: 'daylight',
  ambientSound: 'off',
  ambientVolume: 0.78,
  reducedMotion:
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  ttsRate: 1.0,
};

function alignSpread(targetSpread: number, totalPages: number): number {
  const minSpread = FRONT_COVER_SPREAD;
  const maxSpread = getBackCoverSpread(totalPages);
  const clamped = Math.max(minSpread, Math.min(maxSpread, targetSpread));
  return clamped === FRONT_COVER_SPREAD
    ? FRONT_COVER_SPREAD
    : Math.min(maxSpread, Math.round(clamped / 2) * 2);
}

interface BookStoreState {
  hydrated: boolean;
  books: Book[];
  deletedSampleIds: string[];
  activeBookId: string | null;
  hoveredBookId: string | null;
  hoveredBoard: boolean;
  activeBay: number;
  phase: ReaderPhase;
  spreadIndex: number;
  flipCommand: FlipCommand | null;
  settings: ReaderSettings;
  fontsReady: boolean;

  progress: Record<string, BookProgress>;
  bookmarks: Bookmark[];
  quotes: SavedQuote[];
  vocab: VocabEntry[];
  highlights: HighlightEntry[];
  notes: MarginaliaNote[];
  stats: ReadingStats;
  sessionSeconds: number;
  viewMode: '3d' | '2d';
  selectMode: boolean;
  isSpeaking: boolean;
  readingZoom: number;
  lampOn: boolean;
  vinylPlaying: boolean;
  vinylTrack: VinylTrackId;
  vinylPopoverOpen: boolean;
  hoveredVinyl: boolean;
  hoveredSleeveId: VinylTrackId | null;
  customAudioName: string | null;
  customAudioActive: boolean;
  customQueue: CustomAudioItem[];
  ambientMix: AmbientMix;
  sleepTimerEndsAt: number | null;
  pomodoroMinutes: number;
  pomodoroSecondsLeft: number;
  pomodoroRunning: boolean;
  commandPaletteOpen: boolean;
  dictionaryRequest: DictionaryRequest | null;

  uploadModalOpen: boolean;
  searchModalOpen: boolean;
  libraryModalOpen: boolean;
  shortcutsModalOpen: boolean;
  readerDrawerTab: ReaderDrawerTab;
  searchQuery: string;
  coverTargetBookId: string | null;
  toasts: ToastMessage[];

  hydrate: () => Promise<void>;
  setFontsReady: (ready: boolean) => void;
  setHoveredBookId: (id: string | null) => void;
  setHoveredBoard: (hovered: boolean) => void;
  setActiveBay: (bay: number) => void;
  setViewMode: (mode: '3d' | '2d') => void;
  setSelectMode: (enabled: boolean) => void;
  setReadingZoom: (zoom: number) => void;
  toggleLamp: () => void;
  toggleVinyl: () => void;
  setVinylTrack: (trackId: VinylTrackId, autoPlay?: boolean) => void;
  nextVinylTrack: () => void;
  prevVinylTrack: () => void;
  loadCustomVinylTrack: (file: File) => void;
  addCustomAudioFiles: (files: FileList | File[]) => void;
  removeCustomQueueItem: (id: string) => void;
  clearCustomVinylTrack: () => void;
  setAmbientMixLevel: (channel: keyof AmbientMix, value: number) => void;
  setSleepTimerMinutes: (minutes: number | null) => void;
  checkSleepTimer: () => void;
  setPomodoroMinutes: (minutes: number) => void;
  togglePomodoro: () => void;
  resetPomodoro: () => void;
  tickPomodoro: () => void;
  setCommandPaletteOpen: (open: boolean) => void;
  addNote: (payload: { bookId: string; pageNumber: number; text: string }) => void;
  removeNote: (id: string) => void;
  setVinylPopoverOpen: (open: boolean) => void;
  setHoveredVinyl: (hovered: boolean) => void;
  setHoveredSleeveId: (id: VinylTrackId | null) => void;
  openDictionary: (word: string, pageNumber?: number) => void;
  closeDictionary: () => void;
  toggleReadAloud: () => void;
  stopSpeech: () => void;

  openBook: (id: string) => void;
  closeBook: () => void;
  openSettings: () => void;
  closeSettings: () => void;
  openClock: () => void;
  closeClock: () => void;
  setPhase: (phase: ReaderPhase) => void;
  clearActiveBook: () => void;

  requestFlip: (direction: 'next' | 'prev', cornerBias?: number) => void;
  setSpreadIndex: (index: number) => void;
  jumpToSpread: (targetSpread: number) => void;
  jumpToPage: (pageNumber: number) => void;
  clearFlipCommand: (id: number) => void;

  updateSettings: (partial: Partial<ReaderSettings>) => void;

  setUploadModalOpen: (open: boolean) => void;
  setSearchModalOpen: (open: boolean, targetBookId?: string | null) => void;
  setLibraryModalOpen: (open: boolean) => void;
  setShortcutsModalOpen: (open: boolean) => void;
  setReaderDrawerTab: (tab: ReaderDrawerTab) => void;
  setSearchQuery: (query: string) => void;

  addBook: (book: Omit<Book, 'shelfIndex' | 'slotPosition'>) => Book;
  deleteBook: (bookId: string) => void;
  restoreBook: (book: Book, index: number) => void;
  updateBookMetadata: (
    bookId: string,
    patch: Partial<Pick<Book, 'title' | 'author' | 'subtitle' | 'year' | 'spineColor' | 'textColor' | 'accentColor'>>
  ) => void;
  pairBookManuscript: (
    bookId: string,
    payload: { rawChapters: ChapterContent[]; description?: string; year?: string }
  ) => void;
  reorderBook: (bookId: string, direction: 'up' | 'down') => void;
  moveBookToIndex: (fromIndex: number, toIndex: number) => void;
  setBookCollection: (bookId: string, collection: BookCollection | undefined) => void;
  updateDailyGoal: (minutes: number) => void;
  exportLibraryBackup: () => void;
  importLibraryBackup: (file: File) => Promise<void>;
  updateBookCover: (
    bookId: string,
    payload: {
      coverImageUrl: string;
      spineColor: string;
      textColor: string;
      accentColor?: string;
      isbn?: string;
    }
  ) => void;

  toggleBookmarkForCurrentSpread: (note?: string) => void;
  removeBookmark: (id: string) => void;
  addQuote: (payload: { bookId: string; pageNumber: number; text: string; note?: string }) => void;
  removeQuote: (id: string) => void;
  addVocab: (entry: Omit<VocabEntry, 'id' | 'createdAt'>) => void;
  removeVocab: (id: string) => void;
  addHighlight: (payload: {
    bookId: string;
    pageNumber: number;
    text: string;
    color?: HighlightEntry['color'];
  }) => void;
  removeHighlight: (id: string) => void;
  tickReadingTime: (seconds: number) => void;

  pushToast: (
    text: string,
    tone?: ToastMessage['tone'],
    action?: { label: string; onClick: () => void }
  ) => void;
  dismissToast: (id: string) => void;
}

let cmdId = 0;

function recordBookSpread(
  state: BookStoreState,
  bookId: string,
  spreadIndex: number
): Record<string, BookProgress> {
  const book = state.books.find((b) => b.id === bookId);
  if (!book) return state.progress;
  const prev = state.progress[bookId] ?? {
    spreadIndex: 0,
    totalPages: book.pages.length,
    lastReadAt: Date.now(),
    secondsRead: 0,
    pagesRead: 0,
  };
  const currentPage =
    spreadIndex === FRONT_COVER_SPREAD
      ? 0
      : Math.min(book.pages.length, spreadIndex + 2);
  const next: Record<string, BookProgress> = {
    ...state.progress,
    [bookId]: {
      ...prev,
      spreadIndex,
      totalPages: book.pages.length,
      lastReadAt: Date.now(),
      pagesRead: Math.max(prev.pagesRead, currentPage),
    },
  };
  savePersistedProgress(next);
  return next;
}

export const useBookStore = create<BookStoreState>((set, get) => ({
  hydrated: false,
  books: INITIAL_BOOKS,
  deletedSampleIds: [],
  activeBookId: null,
  hoveredBookId: null,
  hoveredBoard: false,
  activeBay: 0,
  phase: 'shelf',
  spreadIndex: 0,
  flipCommand: null,
  fontsReady: false,

  settings: DEFAULT_SETTINGS,
  progress: {},
  bookmarks: [],
  quotes: [],
  vocab: [],
  highlights: [],
  notes: [],
  stats: getDefaultReadingStats(),
  sessionSeconds: 0,
  viewMode: '3d',
  selectMode: false,
  isSpeaking: false,
  readingZoom: 1.0,
  lampOn: true,
  vinylPlaying: false,
  vinylTrack: 'lofi',
  vinylPopoverOpen: false,
  hoveredVinyl: false,
  hoveredSleeveId: null,
  customAudioName: null,
  customAudioActive: false,
  customQueue: [],
  ambientMix: { crackle: 0, rain: 0, fireplace: 0 },
  sleepTimerEndsAt: null,
  pomodoroMinutes: 25,
  pomodoroSecondsLeft: 25 * 60,
  pomodoroRunning: false,
  commandPaletteOpen: false,
  dictionaryRequest: null,

  uploadModalOpen: false,
  searchModalOpen: false,
  libraryModalOpen: false,
  shortcutsModalOpen: false,
  readerDrawerTab: null,
  searchQuery: '',
  coverTargetBookId: null,
  toasts: [],

  hydrate: async () => {
    if (get().hydrated) return;

    const savedSettings = loadPersistedSettings();
    const mergedSettings: ReaderSettings = {
      ...DEFAULT_SETTINGS,
      ...savedSettings,
    };
    const savedProgress = loadPersistedProgress();
    const savedBookmarks = loadPersistedBookmarks();
    const savedQuotes = loadPersistedQuotes();
    const savedVocab = loadPersistedVocab();
    const savedHighlights = loadPersistedHighlights();
    const savedNotes = loadPersistedNotes();
    const savedStats = loadPersistedStats();
    const savedOrder = loadPersistedOrder();
    const deletedSamples = loadDeletedSampleIds();
    const savedViewMode = loadViewMode();

    if (mergedSettings.autoDayNight) {
      mergedSettings.lightingMood = getAutoLightingMood();
    }

    const storedBooks = await loadPersistedBooks();
    const storedMap = new Map<string, Book>();
    for (const b of storedBooks) {
      storedMap.set(b.id, b);
    }

    // Merge sample books (respecting deleted IDs and persisted cover/metadata overrides)
    const deletedSet = new Set(deletedSamples);
    const merged: Book[] = [];
    for (const sample of INITIAL_BOOKS) {
      if (deletedSet.has(sample.id)) continue;
      const override = storedMap.get(sample.id);
      if (override) {
        merged.push({
          ...sample,
          ...override,
          rawChapters: override.rawChapters ?? sample.rawChapters,
        });
        storedMap.delete(sample.id);
      } else {
        merged.push(sample);
      }
    }

    // Append all user-added books from IndexedDB
    for (const extra of storedMap.values()) {
      merged.push(extra);
    }

    // Apply saved custom ordering when present
    if (savedOrder.length > 0) {
      const orderRank = new Map(savedOrder.map((id, idx) => [id, idx]));
      merged.sort((a, b) => {
        const ra = orderRank.get(a.id) ?? 9999;
        const rb = orderRank.get(b.id) ?? 9999;
        return ra - rb;
      });
    }

    // Re-paginate books with rawChapters if saved fontScale differs from editorial
    const repaginated = merged.map((book) => {
      if (mergedSettings.fontScale !== 'editorial' && book.rawChapters?.length) {
        const { pages, chapters } = paginateChaptersWithToc(
          book.rawChapters,
          mergedSettings.fontScale
        );
        return { ...book, pages, chapters };
      }
      return book;
    });

    const laidOut = layoutBooksAcrossBays(repaginated);

    set({
      hydrated: true,
      books: laidOut,
      deletedSampleIds: deletedSamples,
      settings: mergedSettings,
      progress: savedProgress,
      bookmarks: savedBookmarks,
      quotes: savedQuotes,
      vocab: savedVocab,
      highlights: savedHighlights,
      notes: savedNotes,
      stats: savedStats,
      viewMode: savedViewMode,
    });
  },

  setFontsReady: (fontsReady) => set({ fontsReady }),
  setHoveredBookId: (id) => set({ hoveredBookId: id }),
  setHoveredBoard: (hoveredBoard) => set({ hoveredBoard }),
  setActiveBay: (bay) => set({ activeBay: Math.max(0, bay) }),
  setViewMode: (mode) => {
    saveViewMode(mode);
    set({ viewMode: mode });
  },
  setSelectMode: (selectMode) => set({ selectMode }),
  setReadingZoom: (zoom) =>
    set({ readingZoom: Math.max(0.85, Math.min(1.55, Number(zoom.toFixed(2)))) }),
  toggleLamp: () => {
    const next = !get().lampOn;
    set({ lampOn: next });
    get().pushToast(next ? 'Desk lamp switched on' : 'Desk lamp switched off', 'info');
  },
  toggleVinyl: () => {
    const state = get();
    const next = !state.vinylPlaying;
    const vol = state.settings.ambientVolume || 0.78;
    if (state.customAudioActive && state.customAudioName) {
      setCustomAudioPlaying(next, vol);
      set({ vinylPlaying: next });
      get().pushToast(
        next ? `Playing: ${state.customAudioName}` : 'Audio paused',
        'info'
      );
      return;
    }
    const track = VINYL_TRACKS.find((t) => t.id === state.vinylTrack) ?? VINYL_TRACKS[0];
    setVinylPlayerAudio(next, vol, state.vinylTrack);
    set({ vinylPlaying: next });
    get().pushToast(
      next ? `Now playing: ${track.title} (${track.genre})` : 'Vinyl player paused',
      'info'
    );
  },
  setVinylTrack: (trackId, autoPlay = true) => {
    const state = get();
    const shouldPlay = autoPlay ? true : state.vinylPlaying;
    const track = VINYL_TRACKS.find((t) => t.id === trackId) ?? VINYL_TRACKS[0];
    setVinylPlayerAudio(shouldPlay, state.settings.ambientVolume || 0.78, trackId);
    set({ vinylTrack: trackId, vinylPlaying: shouldPlay, customAudioActive: false });
    if (shouldPlay) {
      get().pushToast(`Spinning “${track.title}” — ${track.genre}`, 'info');
    }
  },
  nextVinylTrack: () => {
    const state = get();
    const idx = VINYL_TRACKS.findIndex((t) => t.id === state.vinylTrack);
    const next = VINYL_TRACKS[(idx + 1) % VINYL_TRACKS.length];
    get().setVinylTrack(next.id, true);
  },
  prevVinylTrack: () => {
    const state = get();
    const idx = VINYL_TRACKS.findIndex((t) => t.id === state.vinylTrack);
    const prev = VINYL_TRACKS[(idx - 1 + VINYL_TRACKS.length) % VINYL_TRACKS.length];
    get().setVinylTrack(prev.id, true);
  },
  loadCustomVinylTrack: (file) => {
    const vol = get().settings.ambientVolume || 0.78;
    const url = loadCustomAudioFile(file, vol);
    if (!url) {
      get().pushToast('Could not load that audio file.', 'error');
      return;
    }
    const cleanName = file.name.replace(/\.[^.]+$/, '');
    set({
      customAudioName: cleanName,
      customAudioActive: true,
      vinylPlaying: true,
    });
    get().pushToast(`Loaded & playing: ${cleanName}`, 'success');
  },
  clearCustomVinylTrack: () => {
    clearCustomAudioFile();
    set({
      customAudioName: null,
      customAudioActive: false,
      vinylPlaying: false,
    });
  },
  addCustomAudioFiles: (files) => {
    const arr = Array.from(files);
    if (arr.length === 0) return;
    const newItems: CustomAudioItem[] = arr.map((f) => ({
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: f.name.replace(/\.[^.]+$/, ''),
      url: URL.createObjectURL(f),
    }));
    const firstFile = arr[0];
    get().loadCustomVinylTrack(firstFile);
    set((s) => ({ customQueue: [...s.customQueue, ...newItems] }));
  },
  removeCustomQueueItem: (id) => {
    set((s) => {
      const target = s.customQueue.find((q) => q.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return { customQueue: s.customQueue.filter((q) => q.id !== id) };
    });
  },
  setAmbientMixLevel: (channel, value) => {
    const clamped = Math.max(0, Math.min(1, value));
    const nextMix = { ...get().ambientMix, [channel]: clamped };
    setAmbientMix(nextMix, get().settings.ambientVolume || 0.78);
    set({ ambientMix: nextMix });
  },
  setSleepTimerMinutes: (minutes) => {
    if (!minutes || minutes <= 0) {
      set({ sleepTimerEndsAt: null });
      get().pushToast('Sleep timer cancelled', 'info');
      return;
    }
    set({ sleepTimerEndsAt: Date.now() + minutes * 60 * 1000 });
    get().pushToast(`Vinyl sleep timer set for ${minutes} min`, 'info');
  },
  checkSleepTimer: () => {
    const endsAt = get().sleepTimerEndsAt;
    if (!endsAt || Date.now() < endsAt) return;
    const state = get();
    if (state.vinylPlaying) {
      if (state.customAudioActive) {
        setCustomAudioPlaying(false, state.settings.ambientVolume || 0.78);
      } else {
        setVinylPlayerAudio(false, state.settings.ambientVolume || 0.78, state.vinylTrack);
      }
    }
    set({ sleepTimerEndsAt: null, vinylPlaying: false });
    get().pushToast('Sleep timer finished — vinyl paused', 'info');
  },
  setPomodoroMinutes: (minutes) => {
    const clamped = Math.max(5, Math.min(90, Math.round(minutes)));
    set({
      pomodoroMinutes: clamped,
      pomodoroSecondsLeft: clamped * 60,
      pomodoroRunning: false,
    });
  },
  togglePomodoro: () => {
    set((s) => ({ pomodoroRunning: !s.pomodoroRunning }));
  },
  resetPomodoro: () => {
    set((s) => ({
      pomodoroRunning: false,
      pomodoroSecondsLeft: s.pomodoroMinutes * 60,
    }));
  },
  tickPomodoro: () => {
    const state = get();
    if (!state.pomodoroRunning) return;
    if (state.pomodoroSecondsLeft <= 1) {
      playTimerChimeSound();
      set({
        pomodoroRunning: false,
        pomodoroSecondsLeft: state.pomodoroMinutes * 60,
      });
      get().pushToast(
        `Focus session complete (${state.pomodoroMinutes} min)! Take a breather.`,
        'success'
      );
      return;
    }
    set({ pomodoroSecondsLeft: state.pomodoroSecondsLeft - 1 });
  },
  setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
  addNote: ({ bookId, pageNumber, text }) => {
    const clean = text.trim();
    if (!clean) return;
    const entry: MarginaliaNote = {
      id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      bookId,
      pageNumber,
      text: clean,
      createdAt: Date.now(),
    };
    const next = [entry, ...get().notes];
    savePersistedNotes(next);
    set({ notes: next });
    get().pushToast(`Pinned margin note to page ${pageNumber}`, 'success');
  },
  removeNote: (id) => {
    const next = get().notes.filter((n) => n.id !== id);
    savePersistedNotes(next);
    set({ notes: next });
  },
  setVinylPopoverOpen: (vinylPopoverOpen) => set({ vinylPopoverOpen }),
  setHoveredVinyl: (hoveredVinyl) => set({ hoveredVinyl }),
  setHoveredSleeveId: (hoveredSleeveId) => set({ hoveredSleeveId }),
  openDictionary: (word, pageNumber) => {
    const state = get();
    const book = state.books.find((b) => b.id === state.activeBookId);
    const resolvedPage =
      pageNumber ??
      (book ? Math.max(1, Math.min(book.pages.length, state.spreadIndex + 1)) : 1);
    set({ dictionaryRequest: { word, pageNumber: resolvedPage } });
  },
  closeDictionary: () => set({ dictionaryRequest: null }),
  toggleReadAloud: () => {
    const state = get();
    if (state.isSpeaking) {
      stopReadingAloud();
      set({ isSpeaking: false });
      return;
    }
    const book = state.books.find((b) => b.id === state.activeBookId);
    if (!book || state.spreadIndex < 0) return;
    const left = book.pages[state.spreadIndex]?.body ?? '';
    const right = book.pages[state.spreadIndex + 1]?.body ?? '';
    const combined = `${left} ${right}`.trim();
    if (!combined) return;
    const ok = speakTextAloud(combined, state.settings.ttsRate, () => {
      set({ isSpeaking: false });
    });
    if (ok) {
      set({ isSpeaking: true });
    } else {
      get().pushToast('Read Aloud is not supported in this browser.', 'error');
    }
  },
  stopSpeech: () => {
    stopReadingAloud();
    set({ isSpeaking: false });
  },

  openBook: (id) => {
    const state = get();
    if (state.viewMode === '3d' && state.phase !== 'shelf') return;
    const book = state.books.find((b) => b.id === id);
    if (!book) return;

    const saved = state.progress[id];
    const startSpread = saved
      ? alignSpread(saved.spreadIndex, book.pages.length)
      : 0;

    set({
      activeBookId: id,
      hoveredBookId: null,
      hoveredBoard: false,
      activeBay: book.bayIndex ?? 0,
      phase: state.viewMode === '2d' ? 'reading' : 'opening',
      spreadIndex: startSpread,
      flipCommand: null,
      readerDrawerTab: null,
    });
  },

  closeBook: () => {
    const state = get();
    stopReadingAloud();
    if (state.activeBookId) {
      recordBookSpread(state, state.activeBookId, state.spreadIndex);
    }
    if (state.viewMode === '2d') {
      set({
        activeBookId: null,
        phase: 'shelf',
        flipCommand: null,
        readerDrawerTab: null,
        selectMode: false,
        isSpeaking: false,
        dictionaryRequest: null,
      });
      return;
    }
    if (state.phase !== 'reading') return;
    set({
      phase: 'closing',
      flipCommand: null,
      readerDrawerTab: null,
      selectMode: false,
      isSpeaking: false,
      dictionaryRequest: null,
    });
  },

  openSettings: () => {
    const state = get();
    if (state.phase !== 'shelf') return;
    set({
      phase: 'to-settings',
      hoveredBoard: false,
      hoveredBookId: null,
      readerDrawerTab: null,
    });
  },

  closeSettings: () => {
    const state = get();
    if (state.phase !== 'settings' && state.phase !== 'to-settings') return;
    set({ phase: 'from-settings', hoveredBoard: false });
  },

  openClock: () => {
    const state = get();
    if (state.phase !== 'shelf') return;
    set({
      phase: 'to-clock',
      hoveredBoard: false,
      hoveredBookId: null,
      readerDrawerTab: null,
    });
  },

  closeClock: () => {
    const state = get();
    if (state.phase !== 'clock' && state.phase !== 'to-clock') return;
    set({ phase: 'from-clock' });
  },

  setPhase: (phase) => set({ phase }),

  clearActiveBook: () =>
    set({
      activeBookId: null,
      phase: 'shelf',
      spreadIndex: 0,
      flipCommand: null,
      readerDrawerTab: null,
    }),

  requestFlip: (direction, cornerBias = 0.2) => {
    const state = get();
    if (state.phase !== 'reading') return;
    const book = state.books.find((b) => b.id === state.activeBookId);
    if (!book) return;

    const minSpread = FRONT_COVER_SPREAD;
    const maxSpread = getBackCoverSpread(book.pages.length);
    if (direction === 'next' && state.spreadIndex >= maxSpread) return;
    if (direction === 'prev' && state.spreadIndex <= minSpread) return;

    if (state.viewMode === '2d') {
      const nextSpread =
        direction === 'next'
          ? state.spreadIndex === FRONT_COVER_SPREAD
            ? 0
            : Math.min(maxSpread, state.spreadIndex + 2)
          : state.spreadIndex === 0
            ? FRONT_COVER_SPREAD
            : Math.max(minSpread, state.spreadIndex - 2);
      const progress = recordBookSpread(state, book.id, nextSpread);
      set({ spreadIndex: nextSpread, progress });
      return;
    }

    cmdId += 1;
    set({ flipCommand: { direction, cornerBias, id: cmdId } });
  },

  setSpreadIndex: (index) => {
    const state = get();
    if (state.activeBookId) {
      const progress = recordBookSpread(state, state.activeBookId, index);
      set({ spreadIndex: index, progress });
    } else {
      set({ spreadIndex: index });
    }
  },

  jumpToSpread: (targetSpread) => {
    const state = get();
    if (state.phase !== 'reading') return;
    const book = state.books.find((b) => b.id === state.activeBookId);
    if (!book) return;
    const aligned = alignSpread(targetSpread, book.pages.length);
    const progress = recordBookSpread(state, book.id, aligned);
    set({ spreadIndex: aligned, flipCommand: null, progress });
  },

  jumpToPage: (pageNumber) => {
    const state = get();
    const book = state.books.find((b) => b.id === state.activeBookId);
    if (!book) return;
    const clampedPage = Math.max(1, Math.min(book.pages.length, pageNumber));
    const spread = Math.floor((clampedPage - 1) / 2) * 2;
    const progress = recordBookSpread(state, book.id, spread);
    set({ spreadIndex: spread, flipCommand: null, progress });
  },

  clearFlipCommand: (id) => {
    if (get().flipCommand?.id === id) {
      set({ flipCommand: null });
    }
  },

  updateSettings: (partial) => {
    const state = get();
    const nextSettings: ReaderSettings = { ...state.settings, ...partial };
    if (partial.autoDayNight === true) {
      nextSettings.lightingMood = getAutoLightingMood();
    }
    savePersistedSettings(nextSettings);

    // Sync Web Audio ambient soundscape live
    if (
      partial.ambientSound !== undefined ||
      partial.ambientVolume !== undefined
    ) {
      setAmbientSoundscape(nextSettings.ambientSound, nextSettings.ambientVolume);
      if (state.vinylPlaying && partial.ambientVolume !== undefined) {
        if (state.customAudioActive) {
          setCustomAudioVolume(nextSettings.ambientVolume);
        } else {
          setVinylPlayerAudio(true, nextSettings.ambientVolume, state.vinylTrack);
        }
      }
    }

    // Dynamically re-paginate books when fontScale changes so pages stay perfectly filled!
    if (partial.fontScale && partial.fontScale !== state.settings.fontScale) {
      const activeBookBefore = state.books.find((b) => b.id === state.activeBookId);
      const ratio =
        activeBookBefore && activeBookBefore.pages.length > 0 && state.spreadIndex >= 0
          ? state.spreadIndex / activeBookBefore.pages.length
          : 0;

      const updatedBooks = state.books.map((book) => {
        if (!book.rawChapters?.length) return book;
        const { pages, chapters } = paginateChaptersWithToc(
          book.rawChapters,
          partial.fontScale!
        );
        return { ...book, pages, chapters };
      });

      let nextSpread = state.spreadIndex;
      if (activeBookBefore && state.spreadIndex >= 0) {
        const updatedActive = updatedBooks.find((b) => b.id === activeBookBefore.id);
        if (updatedActive) {
          nextSpread = alignSpread(
            Math.round(ratio * updatedActive.pages.length),
            updatedActive.pages.length
          );
        }
      }

      set({ settings: nextSettings, books: updatedBooks, spreadIndex: nextSpread });
      return;
    }

    set({ settings: nextSettings });
  },

  setUploadModalOpen: (uploadModalOpen) => set({ uploadModalOpen }),
  setSearchModalOpen: (searchModalOpen, targetBookId = null) =>
    set({
      searchModalOpen,
      coverTargetBookId: searchModalOpen ? targetBookId : null,
    }),
  setLibraryModalOpen: (libraryModalOpen) => set({ libraryModalOpen }),
  setShortcutsModalOpen: (shortcutsModalOpen) => set({ shortcutsModalOpen }),
  setReaderDrawerTab: (readerDrawerTab) => set({ readerDrawerTab }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),

  addBook: (partial) => {
    const existing = get().books;
    const { bayIndex, shelfIndex, slotPosition } = computeNextSlotPosition(
      existing,
      partial.thickness,
      partial.height
    );
    const created: Book = { ...partial, bayIndex, shelfIndex, slotPosition };
    const nextBooks = [...existing, created];
    savePersistedOrder(nextBooks.map((b) => b.id));
    void savePersistedBook(created);
    set({ books: nextBooks, activeBay: bayIndex });
    return created;
  },

  deleteBook: (bookId) => {
    const state = get();
    const index = state.books.findIndex((b) => b.id === bookId);
    if (index === -1) return;
    const removed = state.books[index];
    const remaining = layoutBooksAcrossBays(
      state.books.filter((b) => b.id !== bookId)
    );

    let nextDeleted = state.deletedSampleIds;
    if (removed.source === 'sample' && !nextDeleted.includes(removed.id)) {
      nextDeleted = [...nextDeleted, removed.id];
      saveDeletedSampleIds(nextDeleted);
    }

    void deletePersistedBook(bookId);
    savePersistedOrder(remaining.map((b) => b.id));

    const maxBay = remaining.reduce((m, b) => Math.max(m, b.bayIndex ?? 0), 0);
    const nextActiveBook = state.activeBookId === bookId ? null : state.activeBookId;

    set({
      books: remaining,
      deletedSampleIds: nextDeleted,
      activeBay: Math.min(state.activeBay, maxBay),
      activeBookId: nextActiveBook,
      phase: nextActiveBook ? state.phase : 'shelf',
      readerDrawerTab: nextActiveBook ? state.readerDrawerTab : null,
    });

    get().pushToast(`Removed “${removed.title}”`, 'info', {
      label: 'Undo',
      onClick: () => get().restoreBook(removed, index),
    });
  },

  restoreBook: (book, index) => {
    const state = get();
    if (state.books.some((b) => b.id === book.id)) return;
    const nextList = [...state.books];
    nextList.splice(Math.min(index, nextList.length), 0, book);
    const laidOut = layoutBooksAcrossBays(nextList);

    const nextDeleted = state.deletedSampleIds.filter((id) => id !== book.id);
    if (nextDeleted.length !== state.deletedSampleIds.length) {
      saveDeletedSampleIds(nextDeleted);
    }

    void savePersistedBook(book);
    savePersistedOrder(laidOut.map((b) => b.id));
    set({ books: laidOut, deletedSampleIds: nextDeleted });
    get().pushToast(`Restored “${book.title}”`, 'success');
  },

  updateBookMetadata: (bookId, patch) => {
    const state = get();
    const nextBooks = state.books.map((book) =>
      book.id === bookId ? { ...book, ...patch } : book
    );
    const updated = nextBooks.find((b) => b.id === bookId);
    if (updated) void savePersistedBook(updated);
    set({ books: nextBooks });
  },

  pairBookManuscript: (bookId, payload) => {
    const state = get();
    const { pages, chapters } = paginateChaptersWithToc(
      payload.rawChapters,
      state.settings.fontScale
    );
    const nextBooks = state.books.map((book) =>
      book.id === bookId
        ? {
            ...book,
            rawChapters: payload.rawChapters,
            pages,
            chapters,
            description: payload.description ?? book.description,
            year: payload.year ?? book.year,
            source: 'epub' as const,
            thickness: Math.min(0.29, Math.max(0.15, 0.14 + pages.length * 0.0009)),
          }
        : book
    );
    const laidOut = layoutBooksAcrossBays(nextBooks);
    const updated = laidOut.find((b) => b.id === bookId);
    if (updated) void savePersistedBook(updated);
    set({ books: laidOut });
  },

  reorderBook: (bookId, direction) => {
    const state = get();
    const idx = state.books.findIndex((b) => b.id === bookId);
    if (idx === -1) return;
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= state.books.length) return;

    const reordered = [...state.books];
    const [item] = reordered.splice(idx, 1);
    reordered.splice(swapIdx, 0, item);
    const laidOut = layoutBooksAcrossBays(reordered);

    savePersistedOrder(laidOut.map((b) => b.id));
    set({ books: laidOut });
  },

  updateBookCover: (bookId, payload) => {
    const state = get();
    const nextBooks = state.books.map((book) =>
      book.id === bookId
        ? {
            ...book,
            coverImageUrl: payload.coverImageUrl,
            spineColor: payload.spineColor,
            textColor: payload.textColor,
            accentColor: payload.accentColor ?? book.accentColor,
            isbn: payload.isbn ?? book.isbn,
          }
        : book
    );
    const updated = nextBooks.find((b) => b.id === bookId);
    if (updated) void savePersistedBook(updated);
    set({ books: nextBooks });
  },

  toggleBookmarkForCurrentSpread: (note) => {
    const state = get();
    const book = state.books.find((b) => b.id === state.activeBookId);
    if (!book) return;
    const existing = state.bookmarks.find(
      (bm) => bm.bookId === book.id && bm.spreadIndex === state.spreadIndex
    );
    if (existing && !note) {
      const next = state.bookmarks.filter((bm) => bm.id !== existing.id);
      savePersistedBookmarks(next);
      set({ bookmarks: next });
      get().pushToast('Bookmark removed', 'info');
      return;
    }
    const pageNum = Math.max(1, Math.min(book.pages.length, state.spreadIndex + 1));
    const page = book.pages[pageNum - 1];
    const entry: Bookmark = {
      id: `bm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      bookId: book.id,
      spreadIndex: Math.max(0, state.spreadIndex),
      pageNumber: pageNum,
      chapterTitle: page?.chapterTitle,
      note: note?.trim() || undefined,
      createdAt: Date.now(),
    };
    const next = [entry, ...state.bookmarks.filter((bm) => bm.id !== existing?.id)];
    savePersistedBookmarks(next);
    set({ bookmarks: next });
    get().pushToast(`Bookmarked page ${pageNum}`, 'success');
  },

  removeBookmark: (id) => {
    const next = get().bookmarks.filter((bm) => bm.id !== id);
    savePersistedBookmarks(next);
    set({ bookmarks: next });
  },

  addQuote: ({ bookId, pageNumber, text, note }) => {
    const book = get().books.find((b) => b.id === bookId);
    if (!book || !text.trim()) return;
    const entry: SavedQuote = {
      id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      bookId,
      bookTitle: book.title,
      pageNumber,
      text: text.trim(),
      note: note?.trim() || undefined,
      createdAt: Date.now(),
    };
    const next = [entry, ...get().quotes];
    savePersistedQuotes(next);
    set({ quotes: next });
    get().pushToast('Quote pinned to your reading log', 'success');
  },

  removeQuote: (id) => {
    const next = get().quotes.filter((q) => q.id !== id);
    savePersistedQuotes(next);
    set({ quotes: next });
  },

  addVocab: (entry) => {
    const existing = get().vocab.find(
      (v) => v.word.toLowerCase() === entry.word.toLowerCase()
    );
    if (existing) {
      get().pushToast(`“${entry.word}” is already in your vocabulary`, 'info');
      return;
    }
    const created: VocabEntry = {
      ...entry,
      id: `v-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: Date.now(),
    };
    const next = [created, ...get().vocab];
    savePersistedVocab(next);
    set({ vocab: next });
    get().pushToast(`Saved “${entry.word}” to vocabulary`, 'success');
  },

  removeVocab: (id) => {
    const next = get().vocab.filter((v) => v.id !== id);
    savePersistedVocab(next);
    set({ vocab: next });
  },

  addHighlight: ({ bookId, pageNumber, text, color = 'amber' }) => {
    const clean = text.trim();
    if (!clean) return;
    const entry: HighlightEntry = {
      id: `hl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      bookId,
      pageNumber,
      text: clean,
      color,
      createdAt: Date.now(),
    };
    const next = [entry, ...get().highlights];
    savePersistedHighlights(next);
    set({ highlights: next });
    get().pushToast('Highlighted passage saved', 'success');
  },

  removeHighlight: (id) => {
    const next = get().highlights.filter((h) => h.id !== id);
    savePersistedHighlights(next);
    set({ highlights: next });
  },

  moveBookToIndex: (fromIndex, toIndex) => {
    const state = get();
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= state.books.length ||
      toIndex >= state.books.length
    ) {
      return;
    }
    const list = [...state.books];
    const [moved] = list.splice(fromIndex, 1);
    list.splice(toIndex, 0, moved);
    const laidOut = layoutBooksAcrossBays(list);
    savePersistedOrder(laidOut.map((b) => b.id));
    set({ books: laidOut });
  },

  setBookCollection: (bookId, collection) => {
    const state = get();
    const nextBooks = state.books.map((b) =>
      b.id === bookId ? { ...b, collection } : b
    );
    const updated = nextBooks.find((b) => b.id === bookId);
    if (updated) void savePersistedBook(updated);
    set({ books: nextBooks });
  },

  updateDailyGoal: (minutes) => {
    const clamped = Math.max(5, Math.min(240, Math.round(minutes)));
    const next = { ...get().stats, dailyGoalMinutes: clamped };
    savePersistedStats(next);
    set({ stats: next });
  },

  exportLibraryBackup: () => {
    const state = get();
    const payload: LibraryBackupPayload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      books: state.books,
      order: state.books.map((b) => b.id),
      deletedSampleIds: state.deletedSampleIds,
      settings: state.settings,
      progress: state.progress,
      bookmarks: state.bookmarks,
      quotes: state.quotes,
      vocab: state.vocab,
      highlights: state.highlights,
      stats: state.stats,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `atelier-shelf-backup-${getTodayDateStr()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    get().pushToast('Full library backup downloaded (.json)', 'success');
  },

  importLibraryBackup: async (file) => {
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw) as Partial<LibraryBackupPayload>;
      if (!parsed || !Array.isArray(parsed.books)) {
        get().pushToast('Invalid backup file format.', 'error');
        return;
      }
      const laidOut = layoutBooksAcrossBays(parsed.books);
      await saveAllPersistedBooks(laidOut);
      savePersistedOrder(laidOut.map((b) => b.id));
      const nextDeleted = Array.isArray(parsed.deletedSampleIds) ? parsed.deletedSampleIds : [];
      saveDeletedSampleIds(nextDeleted);
      const nextSettings: ReaderSettings = {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
      };
      savePersistedSettings(nextSettings);
      const nextProgress = parsed.progress ?? {};
      savePersistedProgress(nextProgress);
      const nextBookmarks = Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [];
      savePersistedBookmarks(nextBookmarks);
      const nextQuotes = Array.isArray(parsed.quotes) ? parsed.quotes : [];
      savePersistedQuotes(nextQuotes);
      const nextVocab = Array.isArray(parsed.vocab) ? parsed.vocab : [];
      savePersistedVocab(nextVocab);
      const nextHighlights = Array.isArray(parsed.highlights) ? parsed.highlights : [];
      savePersistedHighlights(nextHighlights);
      const nextStats = parsed.stats ? { ...getDefaultReadingStats(), ...parsed.stats } : get().stats;
      savePersistedStats(nextStats);

      set({
        books: laidOut,
        deletedSampleIds: nextDeleted,
        settings: nextSettings,
        progress: nextProgress,
        bookmarks: nextBookmarks,
        quotes: nextQuotes,
        vocab: nextVocab,
        highlights: nextHighlights,
        stats: nextStats,
        activeBay: 0,
      });
      get().pushToast(`Restored ${laidOut.length} volumes from backup`, 'success');
    } catch {
      get().pushToast('Could not read backup JSON file.', 'error');
    }
  },

  tickReadingTime: (seconds) => {
    const state = get();
    if (!state.activeBookId || state.phase !== 'reading') return;
    const book = state.books.find((b) => b.id === state.activeBookId);
    if (!book) return;
    const prev = state.progress[book.id] ?? {
      spreadIndex: state.spreadIndex,
      totalPages: book.pages.length,
      lastReadAt: Date.now(),
      secondsRead: 0,
      pagesRead: Math.max(1, state.spreadIndex + 1),
    };
    const nextProgress = {
      ...state.progress,
      [book.id]: {
        ...prev,
        secondsRead: prev.secondsRead + seconds,
        lastReadAt: Date.now(),
      },
    };
    savePersistedProgress(nextProgress);

    // Update daily reading stats & streak
    const today = getTodayDateStr();
    const prevStats = state.stats;
    let streakDays = prevStats.streakDays;
    let lastReadDate = prevStats.lastReadDate;
    const todaySeconds = (prevStats.todayDate === today ? prevStats.todaySeconds : 0) + seconds;
    if (lastReadDate !== today) {
      const y = new Date();
      y.setDate(y.getDate() - 1);
      const yesterday = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
      streakDays = lastReadDate === yesterday ? streakDays + 1 : 1;
      lastReadDate = today;
    }
    const nextHistory = { ...(prevStats.dailyHistory ?? {}) };
    nextHistory[today] = (nextHistory[today] ?? 0) + seconds;
    const nextStats: ReadingStats = {
      ...prevStats,
      streakDays,
      lastReadDate,
      todayDate: today,
      todaySeconds,
      dailyHistory: nextHistory,
    };
    savePersistedStats(nextStats);

    set({
      sessionSeconds: state.sessionSeconds + seconds,
      progress: nextProgress,
      stats: nextStats,
    });
  },

  pushToast: (text, tone = 'info', action) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((state) => ({
      toasts: [
        ...state.toasts.slice(-2),
        {
          id,
          text,
          tone,
          actionLabel: action?.label,
          onAction: action?.onClick,
        },
      ],
    }));
    window.setTimeout(() => {
      get().dismissToast(id);
    }, action ? 5500 : 3600);
  },

  dismissToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),
}));
