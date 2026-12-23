import {
  Bookmark,
  BookText,
  ChevronLeft,
  ChevronRight,
  Command,
  Disc3,
  HelpCircle,
  Library,
  List,
  Moon,
  MousePointerClick,
  Music,
  Pause,
  Play,
  Quote,
  Search,
  SkipBack,
  SkipForward,
  Upload,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import {
  FRONT_COVER_SPREAD,
  getBackCoverSpread,
  useBookStore,
} from '../../store/useBookStore';
import {
  onCustomAudioTimeUpdate,
  seekCustomAudio,
  VINYL_TRACKS,
} from '../../utils/audio';

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function HudOverlay() {
  const books = useBookStore((s) => s.books);
  const activeBookId = useBookStore((s) => s.activeBookId);
  const hoveredBookId = useBookStore((s) => s.hoveredBookId);
  const hoveredBoard = useBookStore((s) => s.hoveredBoard);
  const hoveredVinyl = useBookStore((s) => s.hoveredVinyl);
  const hoveredSleeveId = useBookStore((s) => s.hoveredSleeveId);
  const vinylPlaying = useBookStore((s) => s.vinylPlaying);
  const vinylTrack = useBookStore((s) => s.vinylTrack);
  const vinylPopoverOpen = useBookStore((s) => s.vinylPopoverOpen);
  const customAudioName = useBookStore((s) => s.customAudioName);
  const customAudioActive = useBookStore((s) => s.customAudioActive);
  const ambientMix = useBookStore((s) => s.ambientMix);
  const setAmbientMixLevel = useBookStore((s) => s.setAmbientMixLevel);
  const sleepTimerEndsAt = useBookStore((s) => s.sleepTimerEndsAt);
  const setSleepTimerMinutes = useBookStore((s) => s.setSleepTimerMinutes);
  const setCommandPaletteOpen = useBookStore((s) => s.setCommandPaletteOpen);
  const addCustomAudioFiles = useBookStore((s) => s.addCustomAudioFiles);
  const customQueue = useBookStore((s) => s.customQueue);
  const removeCustomQueueItem = useBookStore((s) => s.removeCustomQueueItem);
  const ambientVolume = useBookStore((s) => s.settings.ambientVolume);
  const readingZoom = useBookStore((s) => s.readingZoom);
  const activeBay = useBookStore((s) => s.activeBay);
  const phase = useBookStore((s) => s.phase);
  const spreadIndex = useBookStore((s) => s.spreadIndex);
  const searchQuery = useBookStore((s) => s.searchQuery);
  const lightingMood = useBookStore((s) => s.settings.lightingMood);
  const bookmarks = useBookStore((s) => s.bookmarks);
  const viewMode = useBookStore((s) => s.viewMode);
  const selectMode = useBookStore((s) => s.selectMode);
  const isSpeaking = useBookStore((s) => s.isSpeaking);

  const jumpToSpread = useBookStore((s) => s.jumpToSpread);
  const setActiveBay = useBookStore((s) => s.setActiveBay);
  const setUploadModalOpen = useBookStore((s) => s.setUploadModalOpen);
  const setSearchModalOpen = useBookStore((s) => s.setSearchModalOpen);
  const setLibraryModalOpen = useBookStore((s) => s.setLibraryModalOpen);
  const setShortcutsModalOpen = useBookStore((s) => s.setShortcutsModalOpen);
  const setReaderDrawerTab = useBookStore((s) => s.setReaderDrawerTab);
  const toggleBookmark = useBookStore((s) => s.toggleBookmarkForCurrentSpread);
  const setViewMode = useBookStore((s) => s.setViewMode);
  const setSelectMode = useBookStore((s) => s.setSelectMode);
  const setReadingZoom = useBookStore((s) => s.setReadingZoom);
  const toggleVinyl = useBookStore((s) => s.toggleVinyl);
  const setVinylTrack = useBookStore((s) => s.setVinylTrack);
  const nextVinylTrack = useBookStore((s) => s.nextVinylTrack);
  const prevVinylTrack = useBookStore((s) => s.prevVinylTrack);
  const loadCustomVinylTrack = useBookStore((s) => s.loadCustomVinylTrack);
  const clearCustomVinylTrack = useBookStore((s) => s.clearCustomVinylTrack);
  const setVinylPopoverOpen = useBookStore((s) => s.setVinylPopoverOpen);
  const updateSettings = useBookStore((s) => s.updateSettings);
  const openDictionary = useBookStore((s) => s.openDictionary);
  const toggleReadAloud = useBookStore((s) => s.toggleReadAloud);
  const setSearchQuery = useBookStore((s) => s.setSearchQuery);

  const audioFileInputRef = useRef<HTMLInputElement>(null);
  const [audioTime, setAudioTime] = useState({ current: 0, duration: 0 });

  useEffect(() => {
    onCustomAudioTimeUpdate((current, duration) => {
      setAudioTime({ current, duration });
    });
    return () => onCustomAudioTimeUpdate(null);
  }, []);

  const currentVinylMeta =
    VINYL_TRACKS.find((t) => t.id === vinylTrack) ?? VINYL_TRACKS[0];
  const displayTrackLabel =
    customAudioActive && customAudioName ? customAudioName : currentVinylMeta.title;

  const activeBook = books.find((b) => b.id === activeBookId) ?? null;
  const hoveredBook = books.find((b) => b.id === hoveredBookId) ?? null;
  const isReading = phase === 'reading' && activeBook !== null;
  const isEvening = lightingMood === 'evening';
  const hideChrome =
    phase === 'to-settings' ||
    phase === 'settings' ||
    phase === 'from-settings' ||
    phase === 'to-clock' ||
    phase === 'clock' ||
    phase === 'from-clock';

  const totalBays =
    books.reduce((max, b) => Math.max(max, b.bayIndex ?? 0), 0) + 1;

  const isBookmarked =
    activeBook !== null &&
    bookmarks.some(
      (bm) => bm.bookId === activeBook.id && bm.spreadIndex === spreadIndex
    );

  const totalPages = activeBook?.pages.length ?? 0;
  const backCoverSpread = getBackCoverSpread(totalPages);

  let pageLabel = '';
  if (activeBook) {
    if (spreadIndex === FRONT_COVER_SPREAD) {
      pageLabel = 'Front Cover';
    } else if (spreadIndex === backCoverSpread) {
      pageLabel = 'Back Cover';
    } else {
      const leftNum = Math.min(totalPages, spreadIndex + 1);
      const rightNum = Math.min(totalPages, spreadIndex + 2);
      pageLabel =
        leftNum === rightNum
          ? `Page ${leftNum} of ${totalPages}`
          : `Pages ${leftNum}–${rightNum} of ${totalPages}`;
    }
  }

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSearchModalOpen(true, null);
  };

  return (
    <div className="safe-pad-top safe-pad-bottom safe-pad-x pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
      <div
        className={`flex flex-wrap items-start justify-between gap-3 transition-opacity duration-300 ${
          hideChrome ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <div className="pointer-events-auto select-none">
          <div className="flex items-baseline gap-2.5">
            <h1
              className={`font-display-serif text-[22px] font-medium tracking-tight ${
                isEvening ? 'text-stone-100' : 'text-neutral-900'
              }`}
            >
              Atelier Shelf
            </h1>
            <span
              className={`hidden text-[11px] font-medium tracking-wider uppercase sm:inline ${
                isEvening ? 'text-stone-400' : 'text-neutral-400'
              }`}
            >
              {books.length} Volumes
            </span>
          </div>
          {phase === 'shelf' && viewMode === '3d' && (
            <p
              className={`mt-0.5 text-xs transition-opacity duration-200 ${
                isEvening ? 'text-stone-400' : 'text-neutral-400'
              }`}
            >
              {hoveredSleeveId
                ? (() => {
                    const meta = VINYL_TRACKS.find((t) => t.id === hoveredSleeveId);
                    return meta
                      ? `Record: ${meta.title} — ${meta.genre} (click to spin)`
                      : 'Select a record to spin';
                  })()
                : hoveredVinyl
                  ? vinylPlaying
                    ? 'Vinyl Record Player — Pause'
                    : 'Vinyl Record Player — Play'
                  : hoveredBoard
                    ? 'Notice Board — Open Settings'
                    : hoveredBook
                      ? `${hoveredBook.title} — ${hoveredBook.author}`
                      : 'Select a spine to open & read'}
            </p>
          )}
          {isReading && activeBook && (
            <p
              className={`mt-0.5 text-xs ${
                isEvening ? 'text-stone-300' : 'text-neutral-500'
              }`}
            >
              {activeBook.title} ·{' '}
              <span className={isEvening ? 'text-stone-400' : 'text-neutral-400'}>
                {activeBook.author}
              </span>
            </p>
          )}
        </div>

        <div
          className={`flex flex-wrap items-center gap-2 ${
            hideChrome ? 'pointer-events-none' : 'pointer-events-auto'
          }`}
        >
          <form onSubmit={handleSearchSubmit} className="relative hidden md:block">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400"
              strokeWidth={1.8}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title / cover..."
              aria-label="Search book by title or cover"
              className="glass-pill h-10 w-52 rounded-full pr-4 pl-9 text-xs text-neutral-800 placeholder:text-neutral-400 focus:border-neutral-300 focus:outline-none"
            />
          </form>

          <div className="relative">
            <button
              type="button"
              onClick={() => setVinylPopoverOpen(!vinylPopoverOpen)}
              title="Vinyl record player & music crate"
              className={`glass-button flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-medium ${
                vinylPlaying ? 'text-amber-800' : 'text-neutral-700'
              }`}
            >
              <Disc3
                className={`h-3.5 w-3.5 ${vinylPlaying ? 'animate-spin' : ''}`}
                style={vinylPlaying ? { animationDuration: '4s' } : undefined}
              />
              <span className="hidden lg:inline">
                {vinylPlaying ? displayTrackLabel : 'Vinyl'}
              </span>
            </button>

            <input
              ref={audioFileInputRef}
              type="file"
              multiple
              accept="audio/*,.mp3,.wav,.ogg,.m4a,.flac,.webm"
              className="hidden"
              onChange={(e) => {
                const files = e.target.files;
                if (files && files.length > 0) {
                  if (files.length > 1) {
                    addCustomAudioFiles(files);
                  } else {
                    loadCustomVinylTrack(files[0]);
                  }
                  e.target.value = '';
                }
              }}
            />

            {vinylPopoverOpen && (
              <div
                className="fixed inset-x-3 bottom-3 z-50 max-h-[82dvh] overflow-y-auto rounded-2xl border border-neutral-200/85 bg-white/97 p-3.5 shadow-2xl backdrop-blur-xl sm:absolute sm:inset-auto sm:top-12 sm:right-0 sm:w-80"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-neutral-900">
                      {displayTrackLabel}
                    </p>
                    <p className="text-[10.5px] text-neutral-500">
                      {customAudioActive
                        ? vinylPlaying
                          ? 'Playing custom audio'
                          : 'Custom audio paused'
                        : vinylPlaying
                          ? `Spinning · ${currentVinylMeta.genre} · 33⅓ RPM`
                          : 'Paused · Click Play to listen'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setVinylPopoverOpen(false)}
                    aria-label="Close vinyl menu"
                    className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Transport controls: Previous / Play-Pause / Next */}
                <div className="mb-2.5 flex items-center justify-center gap-2 rounded-xl bg-neutral-50 py-2">
                  <button
                    type="button"
                    onClick={prevVinylTrack}
                    title="Previous record"
                    aria-label="Previous record"
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-neutral-600 transition hover:bg-neutral-200/70"
                  >
                    <SkipBack className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={toggleVinyl}
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-neutral-900 text-white shadow-sm transition hover:bg-neutral-800"
                    title={vinylPlaying ? 'Pause audio' : 'Play audio'}
                    aria-label={vinylPlaying ? 'Pause audio' : 'Play audio'}
                  >
                    {vinylPlaying ? (
                      <Pause className="h-4 w-4" />
                    ) : (
                      <Play className="h-4 w-4 translate-x-[0.5px]" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={nextVinylTrack}
                    title="Next record"
                    aria-label="Next record"
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-neutral-600 transition hover:bg-neutral-200/70"
                  >
                    <SkipForward className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Upload & play user's own MP3 / WAV / M4A / OGG audio */}
                <div className="mb-2.5 space-y-1.5">
                  <button
                    type="button"
                    onClick={() => audioFileInputRef.current?.click()}
                    className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-neutral-300 bg-neutral-50/70 px-3 py-2 text-[11px] font-medium text-neutral-700 transition hover:border-amber-700/40 hover:bg-amber-50/60"
                  >
                    <Music className="h-3.5 w-3.5 text-amber-800" />
                    <span>Load your own audio (MP3, WAV, M4A)</span>
                  </button>

                  {customAudioName && (
                    <div className="rounded-xl bg-amber-50/80 px-2.5 py-2 ring-1 ring-amber-800/15">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[11px] font-medium text-neutral-800">
                          {customAudioName}
                        </span>
                        <button
                          type="button"
                          onClick={clearCustomVinylTrack}
                          title="Remove custom audio"
                          className="cursor-pointer rounded-full p-0.5 text-neutral-400 hover:bg-neutral-200/60 hover:text-neutral-700"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                      {audioTime.duration > 0 && (
                        <div className="mt-1.5 flex items-center gap-2">
                          <span className="text-[9.5px] tabular-nums text-neutral-500">
                            {formatTime(audioTime.current)}
                          </span>
                          <input
                            type="range"
                            min={0}
                            max={audioTime.duration}
                            step={0.5}
                            value={Math.min(audioTime.current, audioTime.duration)}
                            onChange={(e) => seekCustomAudio(Number(e.target.value))}
                            aria-label="Seek custom audio"
                            className="book-slider w-full"
                          />
                          <span className="text-[9.5px] tabular-nums text-neutral-500">
                            {formatTime(audioTime.duration)}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="max-h-60 space-y-1 overflow-y-auto pr-0.5">
                  {VINYL_TRACKS.map((track) => {
                    const active = !customAudioActive && vinylTrack === track.id;
                    return (
                      <button
                        key={track.id}
                        type="button"
                        onClick={() => setVinylTrack(track.id, true)}
                        className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition ${
                          active
                            ? 'bg-amber-50 text-neutral-900 ring-1 ring-amber-800/20'
                            : 'text-neutral-700 hover:bg-neutral-100/80'
                        }`}
                      >
                        <span
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-neutral-900 shadow-xs"
                        >
                          <span
                            className="h-3 w-3 rounded-full"
                            style={{ backgroundColor: track.labelColor }}
                          />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-medium">
                            {track.title}
                          </span>
                          <span className="block text-[10px] text-neutral-500">
                            {track.genre} · {track.bpmLabel}
                          </span>
                        </span>
                        {active && vinylPlaying && (
                          <Disc3
                            className="h-3.5 w-3.5 shrink-0 animate-spin text-amber-800"
                            style={{ animationDuration: '3s' }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-3 flex items-center gap-2 rounded-xl bg-neutral-50 px-3 py-2">
                  <Volume2 className="h-3.5 w-3.5 shrink-0 text-neutral-500" />
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={ambientVolume}
                    onChange={(e) =>
                      updateSettings({ ambientVolume: Number(e.target.value) })
                    }
                    aria-label="Vinyl and ambient volume"
                    className="book-slider w-full"
                  />
                  <span className="min-w-[30px] text-right text-[10.5px] font-semibold tabular-nums text-neutral-600">
                    {Math.round(ambientVolume * 100)}%
                  </span>
                </div>

                {/* Ambient layer mixer (blend under any record or custom MP3) */}
                <div className="mt-2.5 space-y-1.5 rounded-xl bg-neutral-50/90 px-3 py-2">
                  <p className="text-[10px] font-semibold tracking-wider uppercase text-neutral-500">
                    Ambient Mixer
                  </p>
                  {(['crackle', 'rain', 'fireplace'] as const).map((ch) => (
                    <div key={ch} className="flex items-center gap-2">
                      <span className="w-16 text-[10.5px] capitalize text-neutral-600">{ch}</span>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={ambientMix[ch]}
                        onChange={(e) => setAmbientMixLevel(ch, Number(e.target.value))}
                        aria-label={`${ch} layer volume`}
                        className="book-slider flex-1"
                      />
                    </div>
                  ))}
                </div>

                {/* Sleep timer selector */}
                <div className="mt-2.5 flex items-center justify-between gap-1.5 rounded-xl bg-neutral-50/90 px-3 py-2">
                  <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-neutral-600">
                    <Moon className="h-3 w-3 text-amber-800" />
                    Sleep
                  </span>
                  <div className="flex gap-1">
                    {([null, 15, 30, 60] as const).map((m) => {
                      const active =
                        m === null ? sleepTimerEndsAt === null : sleepTimerEndsAt !== null && Math.round((sleepTimerEndsAt - Date.now()) / 60000) > 0 && Math.abs((sleepTimerEndsAt - Date.now()) / 60000 - m) < 10;
                      return (
                        <button
                          key={String(m)}
                          type="button"
                          onClick={() => setSleepTimerMinutes(m)}
                          className={`cursor-pointer rounded-full px-2 py-0.5 text-[10px] font-medium transition ${
                            active
                              ? 'bg-neutral-900 text-white'
                              : 'bg-white text-neutral-600 hover:bg-neutral-200/70'
                          }`}
                        >
                          {m === null ? 'Off' : `${m}m`}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {customQueue.length > 0 && (
                  <div className="mt-2.5 space-y-1">
                    <p className="text-[10px] font-semibold tracking-wider uppercase text-neutral-500">
                      Queue ({customQueue.length})
                    </p>
                    {customQueue.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between rounded-lg bg-neutral-50 px-2.5 py-1 text-[10.5px] text-neutral-700"
                      >
                        <span className="truncate">{item.name}</span>
                        <button
                          type="button"
                          onClick={() => removeCustomQueueItem(item.id)}
                          aria-label="Remove queued track"
                          className="cursor-pointer rounded-full p-0.5 text-neutral-400 hover:text-red-600"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            title="Quick Command Palette (Ctrl/Cmd + K)"
            aria-label="Quick command palette"
            className="glass-button hidden h-10 w-10 cursor-pointer items-center justify-center rounded-full text-neutral-600 sm:flex"
          >
            <Command className="h-3.5 w-3.5" strokeWidth={1.8} />
          </button>

          <button
            type="button"
            onClick={() => setLibraryModalOpen(true)}
            title="Manage shelf"
            className="glass-button flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-xs font-medium text-neutral-800"
          >
            <Library className="h-3.5 w-3.5 text-neutral-600" strokeWidth={1.8} />
            <span className="hidden sm:inline">Shelf</span>
          </button>

          <button
            type="button"
            onClick={() => setUploadModalOpen(true)}
            className="glass-button flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-xs font-medium text-neutral-800"
          >
            <Upload className="h-3.5 w-3.5 text-neutral-600" strokeWidth={1.8} />
            <span className="hidden sm:inline">Upload</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode(viewMode === '3d' ? '2d' : '3d')}
            title={viewMode === '3d' ? 'Switch to 2D Reader' : 'Switch to 3D Shelf'}
            className="glass-button flex h-10 cursor-pointer items-center rounded-full px-3 text-[11px] font-semibold text-neutral-700"
          >
            {viewMode === '3d' ? '2D' : '3D'}
          </button>

          <button
            type="button"
            onClick={() => setShortcutsModalOpen(true)}
            title="Keyboard shortcuts (?)"
            aria-label="Keyboard shortcuts"
            className="glass-button flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-neutral-600"
          >
            <HelpCircle className="h-4 w-4" strokeWidth={1.8} />
          </button>
        </div>
      </div>

      {/* Multi-bay shelf switcher — only visible when shelves span multiple bays */}
      {phase === 'shelf' && viewMode === '3d' && totalBays > 1 && (
        <div className="pointer-events-auto mx-auto mb-1 flex items-center gap-2">
          <div className="glass-pill flex items-center gap-2 rounded-full px-3 py-1.5 text-xs text-neutral-700">
            <button
              type="button"
              disabled={activeBay === 0}
              onClick={() => setActiveBay(activeBay - 1)}
              aria-label="Previous shelf bay"
              className="cursor-pointer rounded-full p-1 hover:bg-neutral-900/5 disabled:opacity-30"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[68px] text-center font-medium tabular-nums">
              Bay {activeBay + 1} / {totalBays}
            </span>
            <button
              type="button"
              disabled={activeBay >= totalBays - 1}
              onClick={() => setActiveBay(activeBay + 1)}
              aria-label="Next shelf bay"
              className="cursor-pointer rounded-full p-1 hover:bg-neutral-900/5 disabled:opacity-30"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Bottom-Center Reading Controls */}
      <div className="flex flex-col items-center gap-1.5 pb-1">
        <div
          aria-hidden={!isReading}
          className={`flex flex-wrap items-center justify-center gap-2 transition-all duration-400 ${
            isReading
              ? 'pointer-events-auto visible translate-y-0 opacity-100'
              : 'pointer-events-none invisible translate-y-4 opacity-0'
          }`}
        >
          <div className="glass-pill flex items-center gap-3 rounded-full px-5 py-2.5">
            <span className="shrink-0 text-[11px] font-medium text-neutral-400">
              Cover
            </span>
            <input
              type="range"
              min={FRONT_COVER_SPREAD}
              max={backCoverSpread}
              step={2}
              value={Math.min(backCoverSpread, Math.max(FRONT_COVER_SPREAD, spreadIndex))}
              disabled={!activeBook}
              onChange={(e) => jumpToSpread(Number(e.target.value))}
              aria-label="Navigate book pages"
              className="book-slider w-36 sm:w-52"
            />
            <span className="shrink-0 text-[11px] font-medium text-neutral-400">
              End
            </span>
            <div className="h-3.5 w-px bg-neutral-900/10" />
            <span className="min-w-[88px] text-center text-xs font-medium tabular-nums text-neutral-700">
              {pageLabel}
            </span>
          </div>

          <div className="glass-pill flex items-center gap-1 rounded-full p-1">
            {viewMode === '3d' && (
              <>
                <button
                  type="button"
                  onClick={() => setReadingZoom(readingZoom - 0.12)}
                  disabled={readingZoom <= 0.86}
                  title="Zoom out"
                  aria-label="Zoom out"
                  className="cursor-pointer rounded-full p-2 text-neutral-700 transition hover:bg-neutral-900/6 disabled:opacity-30"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setReadingZoom(readingZoom > 1.2 ? 1.0 : 1.32)}
                  title="Toggle close-up zoom (or scroll wheel)"
                  aria-label="Reset zoom"
                  className="min-w-[40px] cursor-pointer rounded-full px-1 py-1 text-[10.5px] font-semibold tabular-nums text-neutral-700 hover:bg-neutral-900/6"
                >
                  {Math.round(readingZoom * 100)}%
                </button>
                <button
                  type="button"
                  onClick={() => setReadingZoom(readingZoom + 0.12)}
                  disabled={readingZoom >= 1.54}
                  title="Zoom in closer"
                  aria-label="Zoom in"
                  className="cursor-pointer rounded-full p-2 text-neutral-700 transition hover:bg-neutral-900/6 disabled:opacity-30"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
                <div className="mx-0.5 h-3.5 w-px bg-neutral-900/10" />
                <button
                  type="button"
                  onClick={() => setSelectMode(!selectMode)}
                title="Select text / Highlight / Define (S)"
                aria-label="Toggle text selection mode"
                className={`cursor-pointer rounded-full p-2 transition hover:bg-neutral-900/6 ${
                  selectMode ? 'bg-amber-100 text-amber-900' : 'text-neutral-700'
                }`}
              >
                <MousePointerClick className="h-3.5 w-3.5" />
              </button>
              </>
            )}
            <button
              type="button"
              onClick={() => openDictionary('')}
              title="Dictionary lookup (D)"
              aria-label="Open dictionary"
              className="cursor-pointer rounded-full p-2 text-neutral-700 transition hover:bg-neutral-900/6"
            >
              <BookText className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={toggleReadAloud}
              title={isSpeaking ? 'Stop reading aloud (R)' : 'Read aloud (R)'}
              aria-label="Read aloud"
              className={`cursor-pointer rounded-full p-2 transition hover:bg-neutral-900/6 ${
                isSpeaking ? 'bg-amber-100 text-amber-900' : 'text-neutral-700'
              }`}
            >
              {isSpeaking ? (
                <VolumeX className="h-3.5 w-3.5" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setReaderDrawerTab('toc')}
              title="Table of contents (T)"
              aria-label="Table of contents"
              className="cursor-pointer rounded-full p-2 text-neutral-700 transition hover:bg-neutral-900/6"
            >
              <List className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setReaderDrawerTab('search')}
              title="Search in book (F)"
              aria-label="Search in book"
              className="cursor-pointer rounded-full p-2 text-neutral-700 transition hover:bg-neutral-900/6"
            >
              <Search className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setReaderDrawerTab('quotes')}
              title="Saved quotes"
              aria-label="Saved quotes"
              className="cursor-pointer rounded-full p-2 text-neutral-700 transition hover:bg-neutral-900/6"
            >
              <Quote className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => toggleBookmark()}
              title="Toggle bookmark (B)"
              aria-label="Toggle bookmark"
              className={`cursor-pointer rounded-full p-2 transition hover:bg-neutral-900/6 ${
                isBookmarked ? 'text-red-700' : 'text-neutral-700'
              }`}
            >
              <Bookmark className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>

        <p
          aria-hidden={!isReading}
          className={`rounded-full px-3 py-0.5 text-[10.5px] font-medium tracking-wide backdrop-blur-xs transition-opacity duration-400 ${
            isEvening
              ? 'bg-black/45 text-stone-300'
              : 'bg-white/60 text-neutral-700'
          } ${isReading ? 'visible opacity-100' : 'invisible opacity-0'}`}
        >
          Click pages to flip · Scroll to zoom · Click outside book to return
        </p>
      </div>
      {/* Compact persistent Vinyl Record Player mini-pill (hidden on mobile while reading to avoid overlap) */}
      {!hideChrome && (
        <div
          className={`pointer-events-auto fixed bottom-5 left-5 z-30 items-center gap-1.5 glass-pill rounded-full py-1.5 pr-2 pl-1.5 sm:bottom-6 sm:left-6 ${
            isReading ? 'hidden sm:flex' : 'flex'
          }`}
        >
          <button
            type="button"
            onClick={toggleVinyl}
            title={vinylPlaying ? 'Pause vinyl audio' : 'Play vinyl audio'}
            aria-label={vinylPlaying ? 'Pause vinyl audio' : 'Play vinyl audio'}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-neutral-900 text-white transition hover:bg-neutral-800"
          >
            {vinylPlaying ? (
              <Pause className="h-3.5 w-3.5" />
            ) : (
              <Play className="h-3.5 w-3.5 translate-x-[0.5px]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setVinylPopoverOpen(!vinylPopoverOpen)}
            title="Open vinyl crate & load audio"
            className="flex max-w-[140px] cursor-pointer items-center gap-1.5 px-1 text-left"
          >
            <Disc3
              className={`h-3.5 w-3.5 shrink-0 ${
                vinylPlaying ? 'animate-spin text-amber-800' : 'text-neutral-500'
              }`}
              style={vinylPlaying ? { animationDuration: '3.5s' } : undefined}
            />
            <span className="truncate text-[11.5px] font-medium text-neutral-800">
              {displayTrackLabel}
            </span>
          </button>
          <button
            type="button"
            onClick={nextVinylTrack}
            title="Next vinyl track"
            aria-label="Next vinyl track"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-neutral-600 transition hover:bg-neutral-900/6"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
