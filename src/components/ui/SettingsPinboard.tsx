import { ArrowLeft } from 'lucide-react';
import { useBookStore } from '../../store/useBookStore';
import type {
  FontFamily,
  FontScale,
  LightingMood,
  PaperTone,
} from '../../types/book';
import { playPinClickSound } from '../../utils/audio';

function PinDot({
  color,
  active = true,
  className = '',
}: {
  color: string;
  active?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`push-pin inline-block shrink-0 ${className} ${
        active ? 'scale-100 opacity-100' : 'scale-50 opacity-0'
      }`}
      style={{
        background: `radial-gradient(circle at 32% 30%, rgba(255,255,255,0.65) 0%, ${color} 42%, rgba(0,0,0,0.28) 125%)`,
      }}
    />
  );
}

export function SettingsPinboard() {
  const phase = useBookStore((s) => s.phase);
  const settings = useBookStore((s) => s.settings);
  const quotes = useBookStore((s) => s.quotes);
  const stats = useBookStore((s) => s.stats);
  const lampOn = useBookStore((s) => s.lampOn);
  const toggleLamp = useBookStore((s) => s.toggleLamp);
  const updateSettings = useBookStore((s) => s.updateSettings);
  const closeSettings = useBookStore((s) => s.closeSettings);

  if (phase !== 'settings') return null;

  const pinClick = (nextSound = settings.soundEnabled) => {
    playPinClickSound(nextSound);
  };

  const paperOptions: Array<{ id: PaperTone; label: string; swatch: string }> = [
    { id: 'ivory', label: 'Ivory', swatch: '#f7f6f2' },
    { id: 'cream', label: 'Warm Cream', swatch: '#f3ede0' },
    { id: 'sepia', label: 'Soft Sepia', swatch: '#e9dcc5' },
  ];

  const fontOptions: Array<{ id: FontScale; label: string; sample: string }> = [
    { id: 'compact', label: 'Compact', sample: 'Aa' },
    { id: 'editorial', label: 'Editorial', sample: 'Aa' },
    { id: 'large', label: 'Large', sample: 'Aa' },
  ];

  const familyOptions: Array<{ id: FontFamily; label: string; css: string }> = [
    { id: 'garamond', label: 'Garamond', css: '"EB Garamond", Georgia, serif' },
    { id: 'literata', label: 'Literata', css: '"Literata", Georgia, serif' },
    { id: 'lora', label: 'Lora', css: '"Lora", Georgia, serif' },
    { id: 'serif4', label: 'Source Serif', css: '"Source Serif 4", Georgia, serif' },
    { id: 'sans', label: 'Inter Sans', css: '"Inter", sans-serif' },
    { id: 'hyperlegible', label: 'Hyperlegible', css: '"Atkinson Hyperlegible", sans-serif' },
  ];

  const lightOptions: Array<{ id: LightingMood; label: string; swatch: string }> = [
    { id: 'daylight', label: 'Soft Daylight', swatch: '#fff6e8' },
    { id: 'warm', label: 'Warm Linen', swatch: '#f0d8b2' },
    { id: 'bright', label: 'Bright Studio', swatch: '#f5f8fc' },
    { id: 'evening', label: 'Evening Study', swatch: '#2b241e' },
  ];

  const speedLabel =
    settings.flipSpeed <= 0.52
      ? 'Brisk'
      : settings.flipSpeed <= 0.78
        ? 'Natural'
        : 'Unhurried';

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center overflow-y-auto p-5 transition-opacity duration-300 sm:p-8"
      style={{ animation: 'pinboardFadeIn 280ms cubic-bezier(0.22, 1, 0.36, 1) forwards' }}
      onClick={closeSettings}
    >
      <div
        className="relative my-auto w-full max-w-[760px] select-none"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => {
            pinClick();
            closeSettings();
          }}
          className="pinned-note mb-4 inline-flex -rotate-2 cursor-pointer items-center gap-2 rounded-sm bg-[#faf6ee] px-4 py-2 text-xs font-medium text-neutral-800 transition hover:rotate-0 hover:bg-white"
        >
          <PinDot color="#b04d39" />
          <ArrowLeft className="h-3.5 w-3.5 text-neutral-600" />
          <span>Back to Bookshelf</span>
        </button>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Card 1: Page Typography */}
          <div className="pinned-note relative -rotate-[1deg] rounded-sm bg-[#fbf7ef] p-4.5">
            <div className="absolute -top-2 left-1/2 -translate-x-1/2">
              <PinDot color="#b04d39" />
            </div>
            <h3 className="font-display-serif text-lg font-semibold text-neutral-900">
              Page Typography
            </h3>
            <p className="mb-2 text-[11px] text-neutral-500">
              Choose your reading typeface &amp; scale.
            </p>
            <div className="mb-2.5 flex flex-wrap gap-1.5">
              {familyOptions.map((fam) => {
                const active = settings.fontFamily === fam.id;
                return (
                  <button
                    key={fam.id}
                    type="button"
                    onClick={() => {
                      pinClick();
                      updateSettings({ fontFamily: fam.id });
                    }}
                    style={{ fontFamily: fam.css }}
                    className={`cursor-pointer rounded-sm border px-2.5 py-1 text-[11.5px] transition ${
                      active
                        ? 'border-amber-800/40 bg-[#f2e8d4] font-semibold text-neutral-900'
                        : 'border-neutral-200/80 bg-white/75 text-neutral-600 hover:bg-white'
                    }`}
                  >
                    {fam.label}
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {fontOptions.map((opt) => {
                const active = settings.fontScale === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      pinClick();
                      updateSettings({ fontScale: opt.id });
                    }}
                    className={`flex cursor-pointer flex-col items-center rounded-sm border px-2 py-1.5 text-[11px] transition ${
                      active
                        ? 'border-amber-800/35 bg-[#f2e8d4] font-semibold text-neutral-900'
                        : 'border-neutral-200/80 bg-white/70 text-neutral-600 hover:bg-white'
                    }`}
                  >
                    <span
                      className={`font-editorial leading-none ${
                        opt.id === 'compact'
                          ? 'text-sm'
                          : opt.id === 'large'
                            ? 'text-lg'
                            : 'text-base'
                      }`}
                    >
                      {opt.sample}
                    </span>
                    <span className="mt-0.5 text-[10px]">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Card 2: Paper Stock */}
          <div className="pinned-note relative rotate-[1.1deg] rounded-sm bg-[#f5efe2] p-4.5">
            <div className="absolute -top-2 left-1/2 -translate-x-1/2">
              <PinDot color="#4a6379" />
            </div>
            <h3 className="font-display-serif text-lg font-semibold text-neutral-900">
              Paper Stock
            </h3>
            <p className="mb-2.5 text-[11px] text-neutral-500">
              Choose the tone of your printed leaves.
            </p>
            <div className="flex flex-col gap-1.5">
              {paperOptions.map((opt) => {
                const active = settings.paperTone === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      pinClick();
                      updateSettings({ paperTone: opt.id });
                    }}
                    className={`flex cursor-pointer items-center justify-between rounded-sm border px-3 py-1.5 text-xs transition ${
                      active
                        ? 'border-neutral-800/25 bg-white font-semibold text-neutral-900'
                        : 'border-neutral-300/60 bg-white/55 text-neutral-600 hover:bg-white/90'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <span
                        className="h-4 w-4 rounded-xs border border-black/15 shadow-inner"
                        style={{ backgroundColor: opt.swatch }}
                      />
                      <span>{opt.label}</span>
                    </span>
                    <PinDot color="#526a56" active={active} />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Card 3: Page Turn & Reading Pace */}
          <div className="pinned-note relative rotate-[0.7deg] rounded-sm bg-[#e9efe3] p-4.5">
            <div className="absolute -top-2 left-1/2 -translate-x-1/2">
              <PinDot color="#c89235" />
            </div>
            <h3 className="font-display-serif text-lg font-semibold text-neutral-900">
              Page Turn &amp; Pace
            </h3>
            <p className="mb-2.5 text-[11px] text-neutral-600">
              Acoustic paper rustle, turn pace, and motion comfort.
            </p>

            <div className="mb-3 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = !settings.soundEnabled;
                  updateSettings({ soundEnabled: next });
                  pinClick(next);
                }}
                className="flex flex-1 cursor-pointer items-center justify-between rounded-sm border border-neutral-800/12 bg-white/75 px-2.5 py-2 text-[11px] font-medium text-neutral-800 hover:bg-white"
              >
                <span>Turn Sound</span>
                <span className="font-semibold uppercase text-neutral-600">
                  {settings.soundEnabled ? 'On' : 'Off'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  pinClick();
                  updateSettings({ reducedMotion: !settings.reducedMotion });
                }}
                className="flex flex-1 cursor-pointer items-center justify-between rounded-sm border border-neutral-800/12 bg-white/75 px-2.5 py-2 text-[11px] font-medium text-neutral-800 hover:bg-white"
              >
                <span>Calm Motion</span>
                <span className="font-semibold uppercase text-neutral-600">
                  {settings.reducedMotion ? 'On' : 'Off'}
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                pinClick();
                updateSettings({ readingRuler: !settings.readingRuler });
              }}
              className="mb-3 flex w-full cursor-pointer items-center justify-between rounded-sm border border-neutral-800/12 bg-white/75 px-2.5 py-1.5 text-[11px] font-medium text-neutral-800 hover:bg-white"
            >
              <span>Reading Ruler Focus Bar</span>
              <span className="font-semibold uppercase text-neutral-600">
                {settings.readingRuler ? 'On' : 'Off'}
              </span>
            </button>

            <div className="rounded-sm border border-neutral-800/10 bg-white/60 px-3 py-2">
              <div className="mb-1.5 flex items-center justify-between text-[11px] text-neutral-700">
                <span className="font-medium">Turn Pace</span>
                <span className="font-semibold text-neutral-900">
                  {speedLabel} ({settings.flipSpeed.toFixed(2)}s)
                </span>
              </div>
              <input
                type="range"
                min={0.42}
                max={1.0}
                step={0.04}
                value={settings.flipSpeed}
                onChange={(e) =>
                  updateSettings({ flipSpeed: Number(e.target.value) })
                }
                aria-label="Page turn speed"
                className="pin-slider w-full"
              />
            </div>

            <div className="mt-2 rounded-sm border border-neutral-800/10 bg-white/60 px-3 py-1.5">
              <div className="mb-1 flex items-center justify-between text-[10.5px] text-neutral-700">
                <span className="font-medium">Read Aloud Pace</span>
                <span className="font-semibold text-neutral-900">
                  {settings.ttsRate.toFixed(2)}×
                </span>
              </div>
              <input
                type="range"
                min={0.75}
                max={1.5}
                step={0.05}
                value={settings.ttsRate}
                onChange={(e) =>
                  updateSettings({ ttsRate: Number(e.target.value) })
                }
                aria-label="Read aloud speed"
                className="pin-slider w-full"
              />
            </div>
          </div>

          {/* Card 4: Studio Lighting */}
          <div className="pinned-note relative -rotate-[0.9deg] rounded-sm bg-[#f8efe8] p-4.5">
            <div className="absolute -top-2 left-1/2 -translate-x-1/2">
              <PinDot color="#536b56" />
            </div>
            <h3 className="font-display-serif text-lg font-semibold text-neutral-900">
              Room Lighting
            </h3>
            <p className="mb-2.5 text-[11px] text-neutral-500">
              Shift the reading room light warmth live.
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {lightOptions.map((opt) => {
                const active = settings.lightingMood === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      pinClick();
                      updateSettings({ lightingMood: opt.id });
                    }}
                    className={`flex cursor-pointer items-center justify-between rounded-sm border px-2.5 py-2 text-[11px] transition ${
                      active
                        ? 'border-neutral-800/25 bg-white font-semibold text-neutral-900'
                        : 'border-neutral-300/60 bg-white/55 text-neutral-600 hover:bg-white/90'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className="h-4 w-4 rounded-full border border-black/15"
                        style={{ backgroundColor: opt.swatch }}
                      />
                      <span className="truncate">{opt.label}</span>
                    </span>
                    <PinDot color="#b04d39" active={active} className="h-3 w-3!" />
                  </button>
                );
              })}
            </div>

            <div className="mt-2.5 flex gap-1.5">
              <button
                type="button"
                onClick={() => {
                  pinClick();
                  toggleLamp();
                }}
                className="flex flex-1 cursor-pointer items-center justify-between rounded-sm border border-neutral-800/12 bg-white/75 px-2.5 py-1.5 text-[10.5px] font-medium text-neutral-800 hover:bg-white"
              >
                <span>Desk Lamp</span>
                <span className="font-semibold uppercase text-neutral-600">
                  {lampOn ? 'On' : 'Off'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  pinClick();
                  updateSettings({ autoDayNight: !settings.autoDayNight });
                }}
                className="flex flex-1 cursor-pointer items-center justify-between rounded-sm border border-neutral-800/12 bg-white/75 px-2.5 py-1.5 text-[10.5px] font-medium text-neutral-800 hover:bg-white"
              >
                <span>Auto Clock</span>
                <span className="font-semibold uppercase text-neutral-600">
                  {settings.autoDayNight ? 'On' : 'Off'}
                </span>
              </button>
            </div>

            <div className="mt-2.5 flex items-center justify-between rounded-sm border border-neutral-800/10 bg-white/60 px-2.5 py-1.5 text-[10.5px] text-neutral-700">
              <span>
                Streak: <strong className="text-neutral-900">{stats.streakDays}d</strong>
              </span>
              <span>
                Today:{' '}
                <strong className="text-neutral-900">
                  {Math.round(stats.todaySeconds / 60)}/{stats.dailyGoalMinutes}m
                </strong>
              </span>
            </div>

            {quotes.length > 0 && (
              <div className="mt-3 border-t border-neutral-800/10 pt-2.5">
                <p className="mb-1 text-[10px] font-semibold tracking-wider text-neutral-500 uppercase">
                  Latest Pinned Quote
                </p>
                <p className="line-clamp-2 font-editorial text-xs italic text-neutral-700">
                  “{quotes[0].text}”
                </p>
                <p className="mt-0.5 text-[10px] text-neutral-500">
                  — {quotes[0].bookTitle}, p. {quotes[0].pageNumber}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
