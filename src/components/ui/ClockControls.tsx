import { ArrowLeft, Pause, Play, RotateCcw, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useBookStore } from '../../store/useBookStore';
import { playPinClickSound } from '../../utils/audio';
import {
  getClockShared,
  type ShelfClockMode,
  subscribeClockShared,
  updateClockShared,
} from '../scene/DigitalShelfClock';

const TIMER_PRESETS = [5, 15, 25, 45, 60];

/**
 * Clean minimal controls shown ONLY when zoomed into the 3D shelf clock.
 * Lets the user set timer duration, run the stopwatch, toggle 12H/24H, set alarm,
 * toggle LCD backlight, or return to the shelf.
 */
export function ClockControls() {
  const phase = useBookStore((s) => s.phase);
  const closeClock = useBookStore((s) => s.closeClock);
  const soundEnabled = useBookStore((s) => s.settings.soundEnabled);
  const pomodoroMinutes = useBookStore((s) => s.pomodoroMinutes);
  const pomodoroRunning = useBookStore((s) => s.pomodoroRunning);
  const setPomodoroMinutes = useBookStore((s) => s.setPomodoroMinutes);
  const togglePomodoro = useBookStore((s) => s.togglePomodoro);
  const resetPomodoro = useBookStore((s) => s.resetPomodoro);

  const [, setTick] = useState(0);
  useEffect(() => subscribeClockShared(() => setTick((t) => t + 1)), []);

  if (phase !== 'clock') return null;

  const shared = getClockShared();
  const clickSound = () => playPinClickSound(soundEnabled);

  const setMode = (m: ShelfClockMode) => {
    clickSound();
    updateClockShared({ mode: m });
  };

  return (
    <div
      className="pointer-events-none fixed inset-0 z-30 flex flex-col items-center justify-between p-5 sm:p-8"
      onClick={closeClock}
    >
      {/* Top-left return pill */}
      <div className="pointer-events-auto flex w-full max-w-xl items-center justify-between">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            clickSound();
            closeClock();
          }}
          className="glass-button inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-neutral-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Bookshelf</span>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            clickSound();
            updateClockShared({ backlight: !shared.backlight });
          }}
          className={`glass-button inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium ${
            shared.backlight ? 'text-emerald-800' : 'text-neutral-700'
          }`}
        >
          <Sun className="h-3.5 w-3.5" />
          <span>Backlight {shared.backlight ? 'On' : 'Off'}</span>
        </button>
      </div>

      {/* Bottom compact hardware control bar (stays cleanly below the zoomed LCD clock) */}
      <div
        className="pointer-events-auto glass-pill w-full max-w-md space-y-3 rounded-3xl p-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mode switcher: Clock / Stopwatch / Timer */}
        <div className="grid grid-cols-3 gap-1.5 rounded-full bg-neutral-900/6 p-1">
          {(
            [
              { id: 'clock', label: 'Clock' },
              { id: 'stopwatch', label: 'Stopwatch' },
              { id: 'timer', label: 'Timer' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`cursor-pointer rounded-full py-1.5 text-xs font-medium transition ${
                shared.mode === m.id
                  ? 'bg-neutral-900 text-white shadow-xs'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Mode-specific controls */}
        {shared.mode === 'clock' && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <button
              type="button"
              onClick={() => {
                clickSound();
                updateClockShared({ use24h: !shared.use24h });
              }}
              className="cursor-pointer rounded-full border border-neutral-200 bg-white px-3.5 py-1.5 text-xs font-medium text-neutral-800 hover:bg-neutral-50"
            >
              Format: <strong>{shared.use24h ? '24H' : '12H'}</strong>
            </button>
            <label className="flex items-center gap-2 text-xs text-neutral-600">
              <span>Alarm</span>
              <input
                type="time"
                value={shared.alarmText}
                onChange={(e) => updateClockShared({ alarmText: e.target.value || '06:00' })}
                className="rounded-full border border-neutral-200 bg-white px-3 py-1 text-xs font-medium text-neutral-800 focus:outline-none"
              />
            </label>
          </div>
        )}

        {shared.mode === 'stopwatch' && (
          <div className="flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                clickSound();
                updateClockShared({ swRunning: !shared.swRunning });
              }}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-neutral-900 px-5 py-2 text-xs font-medium text-white hover:bg-neutral-800"
            >
              {shared.swRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{shared.swRunning ? 'Pause' : 'Start'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                clickSound();
                updateClockShared({ swRunning: false, swSeconds: 0 });
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-4 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          </div>
        )}

        {shared.mode === 'timer' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {TIMER_PRESETS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    clickSound();
                    setPomodoroMinutes(m);
                  }}
                  className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition ${
                    pomodoroMinutes === m
                      ? 'bg-amber-800 text-white'
                      : 'border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
                  }`}
                >
                  {m}m
                </button>
              ))}
            </div>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  clickSound();
                  setPomodoroMinutes(pomodoroMinutes - 1);
                }}
                className="h-8 w-8 cursor-pointer rounded-full border border-neutral-200 bg-white text-sm font-medium hover:bg-neutral-50"
              >
                -
              </button>
              <button
                type="button"
                onClick={() => {
                  clickSound();
                  togglePomodoro();
                }}
                className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-neutral-900 px-5 py-2 text-xs font-medium text-white hover:bg-neutral-800"
              >
                {pomodoroRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{pomodoroRunning ? 'Pause Timer' : 'Start Timer'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  clickSound();
                  setPomodoroMinutes(pomodoroMinutes + 1);
                }}
                className="h-8 w-8 cursor-pointer rounded-full border border-neutral-200 bg-white text-sm font-medium hover:bg-neutral-50"
              >
                +
              </button>
              <button
                type="button"
                onClick={() => {
                  clickSound();
                  resetPomodoro();
                }}
                title="Reset timer"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
