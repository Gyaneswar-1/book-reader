export type BookSource = 'sample' | 'epub' | 'web' | 'text' | 'pdf';
export type BookCollection = 'reading' | 'favorites' | 'finished' | 'unread';

export interface ChapterContent {
  title: string;
  content: string;
}

export interface ChapterTocEntry {
  title: string;
  startPage: number; // 1-indexed page number
}

export interface BookPage {
  chapterTitle?: string;
  body: string;
  pageNumber: number;
  isChapterStart?: boolean;
}

export interface Book {
  id: string;
  title: string;
  author: string;
  spineColor: string;
  textColor: string;
  accentColor?: string;
  coverImageUrl?: string | null;
  height: number;
  thickness: number;
  depth: number;
  bayIndex?: number;
  shelfIndex: 0 | 1;
  slotPosition: [number, number, number];
  pages: BookPage[];
  chapters?: ChapterTocEntry[];
  rawChapters?: ChapterContent[];
  source: BookSource;
  isbn?: string;
  description?: string;
  subtitle?: string;
  year?: string;
  collection?: BookCollection;
}

export interface Bookmark {
  id: string;
  bookId: string;
  spreadIndex: number;
  pageNumber: number;
  chapterTitle?: string;
  note?: string;
  createdAt: number;
}

export interface SavedQuote {
  id: string;
  bookId: string;
  bookTitle: string;
  pageNumber: number;
  text: string;
  note?: string;
  createdAt: number;
}

export interface VocabEntry {
  id: string;
  word: string;
  phonetic?: string;
  partOfSpeech?: string;
  definition: string;
  example?: string;
  bookId: string;
  bookTitle: string;
  pageNumber: number;
  createdAt: number;
}

export interface HighlightEntry {
  id: string;
  bookId: string;
  pageNumber: number;
  text: string;
  color: 'amber' | 'sage' | 'rose';
  createdAt: number;
}

export interface MarginaliaNote {
  id: string;
  bookId: string;
  pageNumber: number;
  text: string;
  createdAt: number;
}

export interface AmbientMix {
  crackle: number; // 0..1
  rain: number; // 0..1
  fireplace: number; // 0..1
}

export interface CustomAudioItem {
  id: string;
  name: string;
  url: string;
  coverUrl?: string | null;
}

export interface DictionaryDefinition {
  partOfSpeech: string;
  definition: string;
  example?: string;
  synonyms?: string[];
}

export interface DictionaryResult {
  word: string;
  phonetic?: string;
  audioUrl?: string;
  meanings: DictionaryDefinition[];
  source: 'dictionaryapi' | 'offline';
}

export interface BookProgress {
  spreadIndex: number;
  totalPages: number;
  lastReadAt: number;
  secondsRead: number;
  pagesRead: number;
}

export interface ReadingStats {
  streakDays: number;
  lastReadDate: string; // YYYY-MM-DD
  todayDate: string; // YYYY-MM-DD
  todaySeconds: number;
  dailyGoalMinutes: number;
  dailyHistory?: Record<string, number>; // YYYY-MM-DD -> seconds
}

export type ReaderPhase =
  | 'shelf'
  | 'opening'
  | 'reading'
  | 'closing'
  | 'to-settings'
  | 'settings'
  | 'from-settings'
  | 'to-clock'
  | 'clock'
  | 'from-clock';

export type PaperTone = 'ivory' | 'cream' | 'sepia';
export type FontScale = 'compact' | 'editorial' | 'large';
export type FontFamily = 'garamond' | 'literata' | 'lora' | 'serif4' | 'sans' | 'hyperlegible';
export type LightingMood = 'daylight' | 'warm' | 'bright' | 'evening';
export type AmbientSound = 'off' | 'rain' | 'fireplace' | 'library';
export type VinylTrackId =
  | 'lofi'
  | 'midnight'
  | 'bossa'
  | 'waltz'
  | 'synth'
  | 'hearth'
  | 'forest'
  | 'library'
  | 'chirp'
  | 'cat'
  | 'mellohi'
  | 'sweden';

export interface VinylTrackMeta {
  id: VinylTrackId;
  title: string;
  genre: string;
  labelColor: string;
  accentColor: string;
  bpmLabel: string;
}

export interface ReaderSettings {
  soundEnabled: boolean;
  flipSpeed: number;
  fontScale: FontScale;
  fontFamily: FontFamily;
  paperTone: PaperTone;
  lightingMood: LightingMood;
  ambientSound: AmbientSound;
  ambientVolume: number;
  reducedMotion: boolean;
  ttsRate: number;
  autoDayNight?: boolean;
  readingRuler?: boolean;
}

export interface CoverSearchResult {
  id: string;
  title: string;
  author: string;
  coverUrl: string;
  thumbnailUrl?: string;
  isbn?: string;
  publishedYear?: string;
  description?: string;
  source: 'google' | 'openlibrary';
}

export interface ToastMessage {
  id: string;
  text: string;
  tone?: 'info' | 'success' | 'error';
  actionLabel?: string;
  onAction?: () => void;
}
