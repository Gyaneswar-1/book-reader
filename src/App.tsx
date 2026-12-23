import { lazy, Suspense, useEffect } from 'react';
import { BookScene } from './components/scene/BookScene';
import { ClockControls } from './components/ui/ClockControls';
import { CommandPalette } from './components/ui/CommandPalette';
import { DictionaryPopup } from './components/ui/DictionaryPopup';
import { HudOverlay } from './components/ui/HudOverlay';
import { Reader2DView } from './components/ui/Reader2DView';
import { ReaderDrawer } from './components/ui/ReaderDrawer';
import { ReadingRuler } from './components/ui/ReadingRuler';
import { SelectionToolbar } from './components/ui/SelectionToolbar';
import { SelectTextOverlay } from './components/ui/SelectTextOverlay';
import { SettingsPinboard } from './components/ui/SettingsPinboard';
import { ShortcutsModal } from './components/ui/ShortcutsModal';
import { ToastNotice } from './components/ui/ToastNotice';
import { getAutoLightingMood, useBookStore } from './store/useBookStore';

const UploadModal = lazy(() =>
  import('./components/ui/UploadModal').then((m) => ({ default: m.UploadModal }))
);
const CoverSearchModal = lazy(() =>
  import('./components/ui/CoverSearchModal').then((m) => ({
    default: m.CoverSearchModal,
  }))
);
const LibraryModal = lazy(() =>
  import('./components/ui/LibraryModal').then((m) => ({ default: m.LibraryModal }))
);

export default function App() {
  const hydrate = useBookStore((s) => s.hydrate);
  const tickReadingTime = useBookStore((s) => s.tickReadingTime);
  const requestFlip = useBookStore((s) => s.requestFlip);
  const closeBook = useBookStore((s) => s.closeBook);
  const closeSettings = useBookStore((s) => s.closeSettings);
  const closeClock = useBookStore((s) => s.closeClock);
  const setFontsReady = useBookStore((s) => s.setFontsReady);
  const toggleBookmark = useBookStore((s) => s.toggleBookmarkForCurrentSpread);
  const setReaderDrawerTab = useBookStore((s) => s.setReaderDrawerTab);
  const setShortcutsModalOpen = useBookStore((s) => s.setShortcutsModalOpen);
  const setLibraryModalOpen = useBookStore((s) => s.setLibraryModalOpen);
  const setSelectMode = useBookStore((s) => s.setSelectMode);
  const openDictionary = useBookStore((s) => s.openDictionary);
  const closeDictionary = useBookStore((s) => s.closeDictionary);
  const toggleReadAloud = useBookStore((s) => s.toggleReadAloud);

  const phase = useBookStore((s) => s.phase);
  const viewMode = useBookStore((s) => s.viewMode);
  const selectMode = useBookStore((s) => s.selectMode);
  const dictionaryRequest = useBookStore((s) => s.dictionaryRequest);
  const readerDrawerTab = useBookStore((s) => s.readerDrawerTab);
  const uploadModalOpen = useBookStore((s) => s.uploadModalOpen);
  const commandPaletteOpen = useBookStore((s) => s.commandPaletteOpen);
  const setCommandPaletteOpen = useBookStore((s) => s.setCommandPaletteOpen);
  const pomodoroRunning = useBookStore((s) => s.pomodoroRunning);
  const tickPomodoro = useBookStore((s) => s.tickPomodoro);
  const sleepTimerEndsAt = useBookStore((s) => s.sleepTimerEndsAt);
  const checkSleepTimer = useBookStore((s) => s.checkSleepTimer);
  const autoDayNight = useBookStore((s) => s.settings.autoDayNight);
  const updateSettings = useBookStore((s) => s.updateSettings);
  const searchModalOpen = useBookStore((s) => s.searchModalOpen);
  const libraryModalOpen = useBookStore((s) => s.libraryModalOpen);
  const shortcutsModalOpen = useBookStore((s) => s.shortcutsModalOpen);
  const setUploadModalOpen = useBookStore((s) => s.setUploadModalOpen);
  const setSearchModalOpen = useBookStore((s) => s.setSearchModalOpen);

  // Hydrate persisted library, settings, bookmarks, quotes, and progress on boot
  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  // Trigger crisp page canvas re-render once editorial Google Fonts finish loading
  useEffect(() => {
    let active = true;
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (active) setFontsReady(true);
      });
    } else {
      setFontsReady(true);
    }
    return () => {
      active = false;
    };
  }, [setFontsReady]);

  // Track active reading session duration every 5s when tab is visible
  useEffect(() => {
    if (phase !== 'reading') return;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        tickReadingTime(5);
      }
    }, 5000);
    return () => window.clearInterval(id);
  }, [phase, tickReadingTime]);

  // Auto-shift studio lighting mood by local time of day when enabled
  useEffect(() => {
    if (!autoDayNight) return;
    const sync = () => {
      const target = getAutoLightingMood();
      if (useBookStore.getState().settings.lightingMood !== target) {
        updateSettings({ lightingMood: target });
      }
    };
    sync();
    const id = window.setInterval(sync, 5 * 60 * 1000);
    return () => window.clearInterval(id);
  }, [autoDayNight, updateSettings]);

  // Pomodoro focus timer tick (1s)
  useEffect(() => {
    if (!pomodoroRunning) return;
    const id = window.setInterval(() => tickPomodoro(), 1000);
    return () => window.clearInterval(id);
  }, [pomodoroRunning, tickPomodoro]);

  // Vinyl sleep timer checker (every 5s)
  useEffect(() => {
    if (!sleepTimerEndsAt) return;
    const id = window.setInterval(() => checkSleepTimer(), 5000);
    return () => window.clearInterval(id);
  }, [sleepTimerEndsAt, checkSleepTimer]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
        return;
      }

      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');

      if (e.key === 'Escape') {
        if (commandPaletteOpen) {
          setCommandPaletteOpen(false);
          return;
        }
        if (shortcutsModalOpen) {
          setShortcutsModalOpen(false);
          return;
        }
        if (libraryModalOpen) {
          setLibraryModalOpen(false);
          return;
        }
        if (uploadModalOpen) {
          setUploadModalOpen(false);
          return;
        }
        if (searchModalOpen) {
          setSearchModalOpen(false, null);
          return;
        }
        if (dictionaryRequest) {
          closeDictionary();
          return;
        }
        if (selectMode) {
          setSelectMode(false);
          return;
        }
        if (readerDrawerTab) {
          setReaderDrawerTab(null);
          return;
        }
        if (phase === 'settings' || phase === 'to-settings') {
          closeSettings();
          return;
        }
        if (phase === 'clock' || phase === 'to-clock') {
          closeClock();
          return;
        }
        if (phase === 'reading') {
          closeBook();
        }
        return;
      }

      if (isTyping) return;

      if (e.key === '?') {
        e.preventDefault();
        setShortcutsModalOpen(!shortcutsModalOpen);
        return;
      }

      if (uploadModalOpen || searchModalOpen || libraryModalOpen || phase !== 'reading') {
        return;
      }

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        requestFlip('next');
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        requestFlip('prev');
      } else if (e.key === 'b' || e.key === 'B') {
        e.preventDefault();
        toggleBookmark();
      } else if (e.key === 't' || e.key === 'T') {
        e.preventDefault();
        setReaderDrawerTab(readerDrawerTab === 'toc' ? null : 'toc');
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        setReaderDrawerTab(readerDrawerTab === 'search' ? null : 'search');
      } else if ((e.key === 's' || e.key === 'S') && viewMode === '3d') {
        e.preventDefault();
        setSelectMode(!selectMode);
      } else if (e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        const selected = window.getSelection()?.toString().trim() ?? '';
        openDictionary(selected);
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        toggleReadAloud();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    phase,
    viewMode,
    selectMode,
    dictionaryRequest,
    readerDrawerTab,
    uploadModalOpen,
    commandPaletteOpen,
    setCommandPaletteOpen,
    searchModalOpen,
    libraryModalOpen,
    shortcutsModalOpen,
    requestFlip,
    closeBook,
    closeSettings,
    closeClock,
    toggleBookmark,
    toggleReadAloud,
    setSelectMode,
    openDictionary,
    closeDictionary,
    setReaderDrawerTab,
    setUploadModalOpen,
    setSearchModalOpen,
    setLibraryModalOpen,
    setShortcutsModalOpen,
  ]);

  return (
    <main className="relative h-[100dvh] w-screen overflow-hidden">
      {viewMode === '3d' ? <BookScene /> : <Reader2DView />}
      <ReadingRuler />
      <SelectTextOverlay />
      <HudOverlay />
      <ReaderDrawer />
      <SelectionToolbar />
      <DictionaryPopup />
      <SettingsPinboard />
      <ClockControls />
      <ShortcutsModal />
      <CommandPalette />
      <Suspense fallback={null}>
        {uploadModalOpen && <UploadModal />}
        {searchModalOpen && <CoverSearchModal />}
        {libraryModalOpen && <LibraryModal />}
      </Suspense>
      <ToastNotice />
    </main>
  );
}
