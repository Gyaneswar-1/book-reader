import { X } from 'lucide-react';
import { useBookStore } from '../../store/useBookStore';

const SHORTCUTS = [
  { key: '← / →', desc: 'Flip to previous / next page spread' },
  { key: 'S', desc: 'Toggle Select Text & Highlight lens in 3D' },
  { key: 'D', desc: 'Open Dictionary popup' },
  { key: 'R', desc: 'Play / stop Read Aloud (Text-to-Speech)' },
  { key: 'B', desc: 'Toggle bookmark on the current spread' },
  { key: 'T', desc: 'Open Table of Contents drawer' },
  { key: 'F', desc: 'Search text inside the active book' },
  { key: 'Esc', desc: 'Close open modal, drawer, or return to shelf' },
  { key: '?', desc: 'Toggle this keyboard shortcuts sheet' },
];

export function ShortcutsModal() {
  const open = useBookStore((s) => s.shortcutsModalOpen);
  const setOpen = useBookStore((s) => s.setShortcutsModalOpen);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-4 backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-sm rounded-3xl border border-neutral-200/80 bg-white/95 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display-serif text-2xl font-medium text-neutral-900">
            Keyboard Shortcuts
          </h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close shortcuts"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-2.5">
          {SHORTCUTS.map((s) => (
            <div
              key={s.key}
              className="flex items-center justify-between gap-4 text-xs"
            >
              <span className="text-neutral-600">{s.desc}</span>
              <kbd className="shrink-0 rounded-md border border-neutral-200 bg-neutral-100 px-2 py-1 font-mono text-[11px] font-medium text-neutral-800">
                {s.key}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
