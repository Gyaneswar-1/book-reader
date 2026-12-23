import {
  BookOpen,
  Disc3,
  Eye,
  Lamp,
  Library,
  Search,
  Sparkles,
  Sun,
  Timer,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useBookStore } from '../../store/useBookStore';
import { VINYL_TRACKS } from '../../utils/audio';

interface PaletteAction {
  id: string;
  group: string;
  label: string;
  subtitle?: string;
  icon: typeof BookOpen;
  run: () => void;
}

/**
 * Quick Command Palette (Cmd/Ctrl + K) to jump to books, vinyl records,
 * lighting moods, lamp switch, focus timer, and reader controls.
 */
export function CommandPalette() {
  const open = useBookStore((s) => s.commandPaletteOpen);
  const setOpen = useBookStore((s) => s.setCommandPaletteOpen);
  const books = useBookStore((s) => s.books);
  const openBook = useBookStore((s) => s.openBook);
  const setVinylTrack = useBookStore((s) => s.setVinylTrack);
  const toggleVinyl = useBookStore((s) => s.toggleVinyl);
  const vinylPlaying = useBookStore((s) => s.vinylPlaying);
  const lampOn = useBookStore((s) => s.lampOn);
  const toggleLamp = useBookStore((s) => s.toggleLamp);
  const viewMode = useBookStore((s) => s.viewMode);
  const setViewMode = useBookStore((s) => s.setViewMode);
  const settings = useBookStore((s) => s.settings);
  const updateSettings = useBookStore((s) => s.updateSettings);
  const setLibraryModalOpen = useBookStore((s) => s.setLibraryModalOpen);
  const setUploadModalOpen = useBookStore((s) => s.setUploadModalOpen);
  const togglePomodoro = useBookStore((s) => s.togglePomodoro);
  const pomodoroRunning = useBookStore((s) => s.pomodoroRunning);

  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelected(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const actions = useMemo<PaletteAction[]>(() => {
    const list: PaletteAction[] = [
      {
        id: 'act-upload',
        group: 'Quick Actions',
        label: 'Upload Book (EPUB, PDF, TXT, MD)',
        icon: Upload,
        run: () => setUploadModalOpen(true),
      },
      {
        id: 'act-library',
        group: 'Quick Actions',
        label: 'Open Shelf Manager & Reading Stats',
        icon: Library,
        run: () => setLibraryModalOpen(true),
      },
      {
        id: 'act-view',
        group: 'Quick Actions',
        label: viewMode === '3d' ? 'Switch to 2D Focus Reader' : 'Switch to 3D Bookshelf',
        icon: Eye,
        run: () => setViewMode(viewMode === '3d' ? '2d' : '3d'),
      },
      {
        id: 'act-lamp',
        group: 'Quick Actions',
        label: lampOn ? 'Turn Desk Lamp Off' : 'Turn Desk Lamp On',
        icon: Lamp,
        run: () => toggleLamp(),
      },
      {
        id: 'act-vinyl-toggle',
        group: 'Quick Actions',
        label: vinylPlaying ? 'Pause Vinyl Turntable' : 'Play Vinyl Turntable',
        icon: Disc3,
        run: () => toggleVinyl(),
      },
      {
        id: 'act-pomo',
        group: 'Quick Actions',
        label: pomodoroRunning ? 'Pause Focus Timer' : 'Start Focus Timer (Pomodoro)',
        icon: Timer,
        run: () => togglePomodoro(),
      },
      {
        id: 'act-ruler',
        group: 'Accessibility',
        label: settings.readingRuler ? 'Hide Reading Ruler Bar' : 'Show Reading Ruler Bar',
        icon: Sparkles,
        run: () => updateSettings({ readingRuler: !settings.readingRuler }),
      },
      {
        id: 'act-font-dys',
        group: 'Accessibility',
        label: 'Use Atkinson Hyperlegible Font',
        icon: Sparkles,
        run: () => updateSettings({ fontFamily: 'hyperlegible' }),
      },
      ...(['daylight', 'warm', 'bright', 'evening'] as const).map((m) => ({
        id: `mood-${m}`,
        group: 'Lighting Mood',
        label: `Lighting: ${m.charAt(0).toUpperCase() + m.slice(1)}`,
        icon: Sun,
        run: () => updateSettings({ lightingMood: m, autoDayNight: false }),
      })),
      ...books.map((b) => ({
        id: `book-${b.id}`,
        group: 'Books',
        label: b.title,
        subtitle: b.author,
        icon: BookOpen,
        run: () => openBook(b.id),
      })),
      ...VINYL_TRACKS.map((t) => ({
        id: `vinyl-${t.id}`,
        group: 'Vinyl Records',
        label: `Spin “${t.title}”`,
        subtitle: t.genre,
        icon: Disc3,
        run: () => setVinylTrack(t.id, true),
      })),
    ];

    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (a) =>
        a.label.toLowerCase().includes(q) ||
        a.subtitle?.toLowerCase().includes(q) ||
        a.group.toLowerCase().includes(q)
    );
  }, [
    books,
    lampOn,
    openBook,
    pomodoroRunning,
    query,
    setLibraryModalOpen,
    setUploadModalOpen,
    setViewMode,
    setVinylTrack,
    settings.readingRuler,
    toggleLamp,
    togglePomodoro,
    toggleVinyl,
    updateSettings,
    viewMode,
    vinylPlaying,
  ]);

  if (!open) return null;

  const safeSelected = Math.min(selected, Math.max(0, actions.length - 1));

  const runAction = (action?: PaletteAction) => {
    if (!action) return;
    setOpen(false);
    action.run();
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-start justify-center bg-black/28 px-4 pt-[14vh] backdrop-blur-xs"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-3xl border border-neutral-200/85 bg-white/97 shadow-2xl backdrop-blur-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-neutral-200/70 px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-neutral-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelected(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelected((s) => (s + 1) % Math.max(1, actions.length));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelected((s) => (s - 1 + Math.max(1, actions.length)) % Math.max(1, actions.length));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                runAction(actions[safeSelected]);
              }
            }}
            placeholder="Jump to a book, vinyl record, mood, or action…"
            className="w-full bg-transparent text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close command palette"
            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {actions.length === 0 ? (
            <p className="py-8 text-center text-xs text-neutral-400">
              No matching commands found.
            </p>
          ) : (
            actions.map((action, idx) => {
              const Icon = action.icon;
              const isSel = idx === safeSelected;
              return (
                <button
                  key={action.id}
                  type="button"
                  onMouseEnter={() => setSelected(idx)}
                  onClick={() => runAction(action)}
                  className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                    isSel ? 'bg-amber-50 text-neutral-900' : 'text-neutral-700 hover:bg-neutral-100/70'
                  }`}
                >
                  <Icon className={`h-4 w-4 shrink-0 ${isSel ? 'text-amber-800' : 'text-neutral-400'}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium">{action.label}</span>
                    {action.subtitle && (
                      <span className="block truncate text-[10.5px] text-neutral-400">
                        {action.subtitle}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 text-[10px] font-medium uppercase text-neutral-400">
                    {action.group}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
