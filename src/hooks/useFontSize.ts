import { create } from 'zustand';

const KEY = 'v2x-output-font-size';
export const FONT_MIN = 10;
export const FONT_MAX = 24;
export const FONT_DEFAULT = 13;

function readInitial(): number {
  try {
    const n = Number(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
    return Number.isFinite(n) && n >= FONT_MIN && n <= FONT_MAX ? n : FONT_DEFAULT;
  } catch {
    return FONT_DEFAULT;
  }
}

/** One store, so the result toolbar (A- / A+) and Settings change the same size. Persisted per browser. */
const useFontSizeStore = create<{ size: number; setSize: (n: number) => void }>((set) => ({
  size: readInitial(),
  setSize: (n) => {
    const size = Math.min(FONT_MAX, Math.max(FONT_MIN, Math.round(n)));
    try {
      localStorage.setItem(KEY, JSON.stringify(size));
    } catch {
      // quota / unavailable — non-fatal
    }
    set({ size });
  },
}));

/** Result font size (A- / A+), persisted. */
export function useFontSize() {
  const size = useFontSizeStore((s) => s.size);
  const setSize = useFontSizeStore((s) => s.setSize);
  return {
    size,
    setSize,
    decrease: () => setSize(size - 1),
    increase: () => setSize(size + 1),
    reset: () => setSize(FONT_DEFAULT),
    canDecrease: size > FONT_MIN,
    canIncrease: size < FONT_MAX,
  };
}
