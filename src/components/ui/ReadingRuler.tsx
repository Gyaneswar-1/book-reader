import { useEffect, useState } from 'react';
import { useBookStore } from '../../store/useBookStore';

/**
 * Subtle accessible horizontal reading-ruler focus bar that follows pointer or touch Y
 * to help track lines effortlessly while reading.
 */
export function ReadingRuler() {
  const enabled = useBookStore((s) => s.settings.readingRuler);
  const phase = useBookStore((s) => s.phase);
  const [y, setY] = useState(320);

  useEffect(() => {
    if (!enabled || phase !== 'reading') return;
    const onMove = (e: MouseEvent) => setY(e.clientY);
    const onTouch = (e: TouchEvent) => {
      if (e.touches[0]) setY(e.touches[0].clientY);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('touchmove', onTouch, { passive: true });
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('touchmove', onTouch);
    };
  }, [enabled, phase]);

  if (!enabled || phase !== 'reading') return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 z-10 h-11 -translate-y-1/2 border-y border-amber-700/25 bg-amber-300/14 backdrop-brightness-105 transition-[top] duration-75"
      style={{ top: y }}
    />
  );
}
