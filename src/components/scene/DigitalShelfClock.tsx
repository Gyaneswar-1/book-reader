import { RoundedBox } from '@react-three/drei';
import { type ThreeEvent, useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useBookStore } from '../../store/useBookStore';
import { playPinClickSound } from '../../utils/audio';

export const SHELF_CLOCK_WORLD_POS: [number, number, number] = [-1.52, 1.38, 0.1];

export type ShelfClockMode = 'clock' | 'stopwatch' | 'timer';

/**
 * Shared lightweight external state so the zoomed-in ClockControls overlay and
 * the 3D matte-black LCD canvas stay cleanly synchronized at zero extra re-renders.
 */
interface ClockSharedState {
  mode: ShelfClockMode;
  use24h: boolean;
  backlight: boolean;
  swRunning: boolean;
  swSeconds: number;
  alarmText: string;
}

const clockShared: ClockSharedState = {
  mode: 'clock',
  use24h: false,
  backlight: false,
  swRunning: false,
  swSeconds: 0,
  alarmText: '06:00',
};

const clockListeners = new Set<() => void>();
function emitClockChange() {
  clockListeners.forEach((fn) => fn());
}

export function getClockShared(): ClockSharedState {
  return clockShared;
}

export function subscribeClockShared(fn: () => void): () => void {
  clockListeners.add(fn);
  return () => {
    clockListeners.delete(fn);
  };
}

export function updateClockShared(patch: Partial<ClockSharedState>): void {
  Object.assign(clockShared, patch);
  emitClockChange();
}

/** Seven-segment digit bitmasks: [top, topRight, botRight, bot, botLeft, topLeft, mid] */
const SEG_MAP: Record<string, number[]> = {
  '0': [1, 1, 1, 1, 1, 1, 0],
  '1': [0, 1, 1, 0, 0, 0, 0],
  '2': [1, 1, 0, 1, 1, 0, 1],
  '3': [1, 1, 1, 1, 0, 0, 1],
  '4': [0, 1, 1, 0, 0, 1, 1],
  '5': [1, 0, 1, 1, 0, 1, 1],
  '6': [1, 0, 1, 1, 1, 1, 1],
  '7': [1, 1, 1, 0, 0, 0, 0],
  '8': [1, 1, 1, 1, 1, 1, 1],
  '9': [1, 1, 1, 1, 0, 1, 1],
  ' ': [0, 0, 0, 0, 0, 0, 0],
};

function drawHSeg(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  thick: number
) {
  const b = thick * 0.48;
  ctx.beginPath();
  ctx.moveTo(x + b, y);
  ctx.lineTo(x + len - b, y);
  ctx.lineTo(x + len, y + thick / 2);
  ctx.lineTo(x + len - b, y + thick);
  ctx.lineTo(x + b, y + thick);
  ctx.lineTo(x, y + thick / 2);
  ctx.closePath();
  ctx.fill();
}

function drawVSeg(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  thick: number
) {
  const b = thick * 0.48;
  ctx.beginPath();
  ctx.moveTo(x + thick / 2, y);
  ctx.lineTo(x + thick, y + b);
  ctx.lineTo(x + thick, y + len - b);
  ctx.lineTo(x + thick / 2, y + len);
  ctx.lineTo(x, y + len - b);
  ctx.lineTo(x, y + b);
  ctx.closePath();
  ctx.fill();
}

function drawSevenSegDigit(
  ctx: CanvasRenderingContext2D,
  ch: string,
  x: number,
  y: number,
  w: number,
  h: number,
  t: number,
  onColor: string,
  offColor: string
) {
  const bits = SEG_MAP[ch] ?? SEG_MAP[' '];
  const half = (h - t) / 2;
  const gap = Math.max(1.5, t * 0.14);

  const draw = (idx: number, fn: () => void) => {
    ctx.fillStyle = bits[idx] ? onColor : offColor;
    fn();
  };

  draw(0, () => drawHSeg(ctx, x + gap, y, w - gap * 2, t));
  draw(6, () => drawHSeg(ctx, x + gap, y + half, w - gap * 2, t));
  draw(3, () => drawHSeg(ctx, x + gap, y + h - t, w - gap * 2, t));
  draw(5, () => drawVSeg(ctx, x, y + gap, half + t * 0.2 - gap, t));
  draw(1, () => drawVSeg(ctx, x + w - t, y + gap, half + t * 0.2 - gap, t));
  draw(4, () => drawVSeg(ctx, x, y + half + t * 0.8 + gap * 0.4, half + t * 0.2 - gap, t));
  draw(2, () =>
    drawVSeg(ctx, x + w - t, y + half + t * 0.8 + gap * 0.4, half + t * 0.2 - gap, t)
  );
}

function formatTwo(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

/**
 * Classic minimalist matte-black rounded-rectangle monochrome LCD desk clock
 * modeled after the user's reference image. Zero specular glare hotspot!
 * - Zoomed out (on shelf): shows ONLY bold clean time (HH:MM)
 * - Click to zoom in: full classic LCD layout (AM/PM, TIMER/ALARM, DATE, MODE)
 */
export function DigitalShelfClock({ position }: { position: [number, number, number] }) {
  const [hovered, setHovered] = useState(false);
  const [sharedVer, setSharedVer] = useState(0);

  const phase = useBookStore((s) => s.phase);
  const soundEnabled = useBookStore((s) => s.settings.soundEnabled);
  const lightingMood = useBookStore((s) => s.settings.lightingMood);
  const openClock = useBookStore((s) => s.openClock);
  const pomodoroMinutes = useBookStore((s) => s.pomodoroMinutes);
  const pomodoroSecondsLeft = useBookStore((s) => s.pomodoroSecondsLeft);
  const pomodoroRunning = useBookStore((s) => s.pomodoroRunning);

  const isZoomedIn = phase === 'clock' || phase === 'to-clock';

  useEffect(() => subscribeClockShared(() => setSharedVer((v) => v + 1)), []);

  // Stopwatch ticker shared across zoom in/out
  useEffect(() => {
    const id = window.setInterval(() => {
      if (clockShared.swRunning) {
        clockShared.swSeconds += 1;
        emitClockChange();
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const { canvas, lcdTex } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 640;
    c.height = 300;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return { canvas: c, lcdTex: t };
  }, []);

  useEffect(() => () => lcdTex.dispose(), [lcdTex]);

  const lastKeyRef = useRef('');

  const paintLcd = () => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const now = new Date();
    const sec = now.getSeconds();
    const blink = sec % 2 === 0;
    const isEvening = lightingMood === 'evening';
    const lit = clockShared.backlight || isEvening;

    // Classic monochrome sage-grey LCD panel (warm soft mint-amber tint when backlit)
    const lcdBg = lit ? '#a8bfa9' : '#c6d1c3';
    const lcdBgBot = lit ? '#9cb49e' : '#b9c6b6';
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, lcdBg);
    grad.addColorStop(1, lcdBgBot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle matte border shadow inside recessed LCD frame
    ctx.strokeStyle = 'rgba(20, 28, 22, 0.16)';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

    const onColor = '#111612';
    const offColor = 'rgba(17, 22, 18, 0.045)';

    const mode = clockShared.mode;
    let dStr = '1200';
    let showColon = blink;
    let ampmLabel = '';

    if (mode === 'clock' || !isZoomedIn) {
      let hr = now.getHours();
      if (!clockShared.use24h) {
        ampmLabel = hr >= 12 ? 'PM' : 'AM';
        hr = hr % 12 || 12;
      } else {
        ampmLabel = '24H';
      }
      dStr = `${formatTwo(hr)}${formatTwo(now.getMinutes())}`;
    } else if (mode === 'stopwatch') {
      const m = Math.floor(clockShared.swSeconds / 60);
      const s = clockShared.swSeconds % 60;
      dStr = `${formatTwo(m)}${formatTwo(s)}`;
      showColon = !clockShared.swRunning || blink;
    } else {
      const m = Math.floor(pomodoroSecondsLeft / 60);
      const s = pomodoroSecondsLeft % 60;
      dStr = `${formatTwo(m)}${formatTwo(s)}`;
      showColon = !pomodoroRunning || blink;
    }

    if (!isZoomedIn) {
      // ZOOMED OUT: pure ultra-clean giant centered time ONLY (matches user request!)
      const dw = 104;
      const dh = 198;
      const dt = 22;
      const startX = 68;
      const startY = 52;
      const positions = [startX, startX + 122, startX + 286, startX + 408];
      positions.forEach((px, i) => {
        // Hide leading zero gently in 12h clock mode? Keep crisp full 4 digits like ref
        drawSevenSegDigit(ctx, dStr[i], px, startY, dw, dh, dt, onColor, offColor);
      });

      // Crisp centered colon dots
      ctx.fillStyle = showColon ? onColor : offColor;
      const colX = startX + 256;
      ctx.beginPath();
      ctx.arc(colX, startY + dh * 0.34, 13, 0, Math.PI * 2);
      ctx.arc(colX, startY + dh * 0.68, 13, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // ZOOMED IN: faithful classic reference LCD layout with right-hand stacked panels!
      // Tiny AM/PM indicator on far left
      ctx.fillStyle = onColor;
      ctx.font = '700 26px "Inter", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(mode === 'clock' ? ampmLabel : mode === 'stopwatch' ? 'SW' : 'TMR', 22, 86);

      // Large crisp 7-segment HH:MM digits
      const dw = 84;
      const dh = 196;
      const dt = 18;
      const startX = 82;
      const startY = 54;
      const positions = [startX, startX + 98, startX + 228, startX + 326];
      positions.forEach((px, i) => {
        drawSevenSegDigit(ctx, dStr[i], px, startY, dw, dh, dt, onColor, offColor);
      });

      // Colon
      ctx.fillStyle = showColon ? onColor : offColor;
      const colX = startX + 205;
      ctx.beginPath();
      ctx.arc(colX, startY + dh * 0.34, 10, 0, Math.PI * 2);
      ctx.arc(colX, startY + dh * 0.68, 10, 0, Math.PI * 2);
      ctx.fill();

      // Vertical divider line separating right info column (just like the ref!)
      ctx.strokeStyle = 'rgba(17, 22, 18, 0.36)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(506, 26);
      ctx.lineTo(506, canvas.height - 26);
      ctx.stroke();

      // Horizontal dividers inside right column (3 classic boxes)
      ctx.beginPath();
      ctx.moveTo(506, 114);
      ctx.lineTo(618, 114);
      ctx.moveTo(506, 202);
      ctx.lineTo(618, 202);
      ctx.stroke();

      ctx.fillStyle = onColor;
      ctx.textAlign = 'center';
      // Box 1: TIMER / ALARM
      ctx.font = '700 13px "Inter", sans-serif';
      ctx.fillText(mode === 'timer' ? 'TIMER SET' : 'ALARM', 562, 50);
      ctx.font = '700 28px "Inter", monospace';
      ctx.fillText(
        mode === 'timer' ? `${formatTwo(pomodoroMinutes)}:00` : clockShared.alarmText,
        562,
        92
      );

      // Box 2: MONTH / DATE
      ctx.font = '700 13px "Inter", sans-serif';
      ctx.fillText('MONTH / DATE', 562, 138);
      ctx.font = '700 30px "Inter", monospace';
      ctx.fillText(`${now.getMonth() + 1} | ${now.getDate()}`, 562, 180);

      // Box 3: STATUS / MODE
      ctx.font = '700 13px "Inter", sans-serif';
      ctx.fillText('MODE', 562, 226);
      ctx.font = '700 24px "Inter", monospace';
      const statusTxt =
        mode === 'stopwatch'
          ? clockShared.swRunning
            ? 'RUN'
            : 'STOP'
          : mode === 'timer'
            ? pomodoroRunning
              ? 'RUN'
              : 'HOLD'
            : 'CLOCK';
      ctx.fillText(statusTxt, 562, 266);
    }

    lcdTex.needsUpdate = true;
  };

  useFrame(() => {
    const now = new Date();
    const key = [
      now.getHours(),
      now.getMinutes(),
      now.getSeconds(),
      isZoomedIn ? 1 : 0,
      sharedVer,
      clockShared.mode,
      clockShared.use24h ? 1 : 0,
      clockShared.backlight ? 1 : 0,
      clockShared.swSeconds,
      clockShared.swRunning ? 1 : 0,
      pomodoroSecondsLeft,
      pomodoroRunning ? 1 : 0,
      pomodoroMinutes,
      lightingMood,
    ].join('|');
    if (key !== lastKeyRef.current) {
      lastKeyRef.current = key;
      paintLcd();
    }
  });

  const handleClockClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (phase === 'shelf') {
      playPinClickSound(soundEnabled);
      document.body.style.cursor = 'auto';
      openClock();
    }
  };

  const handleTopSnoozeClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    playPinClickSound(soundEnabled);
    if (phase === 'shelf') {
      openClock();
      return;
    }
    updateClockShared({ backlight: !clockShared.backlight });
  };

  return (
    <group
      name="digital-shelf-clock"
      position={position}
      onClick={handleClockClick}
      onPointerOver={(e) => {
        if (phase !== 'shelf') return;
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Classic matte-black rounded-rectangle shell modeled closely after the reference */}
      <RoundedBox
        args={[0.88, 0.42, 0.34]}
        radius={0.072}
        smoothness={6}
        position={[0, 0.21, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color={hovered && phase === 'shelf' ? '#232325' : '#171718'}
          roughness={0.62}
          metalness={0.06}
        />
      </RoundedBox>

      {/* Recessed rounded bezel border around the monochrome LCD panel */}
      <RoundedBox
        args={[0.76, 0.33, 0.025]}
        radius={0.036}
        smoothness={4}
        position={[0, 0.21, 0.162]}
      >
        <meshStandardMaterial color="#0e0e0f" roughness={0.78} metalness={0.04} />
      </RoundedBox>

      {/* Glare-free monochrome LCD screen (meshBasicMaterial = ZERO white reflection hotspot!) */}
      <mesh position={[0, 0.21, 0.176]}>
        <planeGeometry args={[0.71, 0.295]} />
        <meshBasicMaterial map={lcdTex} toneMapped={false} />
      </mesh>

      {/* Sleek wide top snooze / backlight button (matches the reference!) */}
      <RoundedBox
        args={[0.38, 0.028, 0.12]}
        radius={0.01}
        position={[0, 0.424, -0.01]}
        castShadow
        onClick={handleTopSnoozeClick}
      >
        <meshStandardMaterial color="#202022" roughness={0.55} metalness={0.08} />
      </RoundedBox>
    </group>
  );
}
