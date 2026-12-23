/**
 * Lightweight Web Speech API wrapper for Read Aloud (Text-to-Speech).
 */

export function isTtsSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopReadingAloud(): void {
  if (!isTtsSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

export function speakTextAloud(
  text: string,
  rate = 1.0,
  onEnd?: () => void
): boolean {
  if (!isTtsSupported()) return false;
  const clean = text
    .replace(/\*\*/g, '')
    .replace(/\*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return false;

  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(clean);
    utter.rate = Math.max(0.65, Math.min(1.8, rate));
    utter.pitch = 1.0;

    // Prefer a calm natural English voice when available
    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((v) => /en[-_](GB|US)/i.test(v.lang) && /natural|samantha|daniel|google/i.test(v.name)) ||
      voices.find((v) => /^en/i.test(v.lang));
    if (preferred) utter.voice = preferred;

    utter.onend = () => onEnd?.();
    utter.onerror = () => onEnd?.();
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}
