import type { PhotoWithExif } from './photos';

export type Placement = {
  x: number;
  y: number;
  w: number;
  h: number;
};

export type Layout = {
  cols: number;
  height: number;
  placements: Map<string, Placement>;
};

/** Stable 0..1 hash from a string. */
export function hash01(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000) / 1000;
}

export function ratioOf(p: PhotoWithExif): number {
  const w = p.entry.data.image.width;
  const h = p.entry.data.image.height;
  return w && h ? w / h : 1;
}

export function allowedSpans(ratio: number, cols: number): number[] {
  if (cols <= 2) {
    return ratio < 0.8 ? [1] : [1, 2];
  }
  if (cols <= 4) {
    if (ratio < 0.72) return [1];
    if (ratio > 1.55) return [1, 2, 3];
    return [1, 2];
  }
  if (ratio < 0.72) return [1];
  if (ratio < 1) return [1, 2];
  return [1, 2, 3];
}

export function desiredSpan(p: PhotoWithExif, cols: number, salt: string): number {
  const allowed = allowedSpans(ratioOf(p), cols);
  const j = hash01(`${p.entry.id}-${salt}`);
  if (allowed.length === 1) return allowed[0];
  if (allowed.length === 2) return j < 0.62 ? allowed[0] : allowed[1];
  return j < 0.45 ? allowed[0] : j < 0.82 ? allowed[1] : allowed[2];
}

function bestWindow(heights: number[], span: number): { x: number; y: number; waste: number } {
  let best = { x: 0, y: Number.POSITIVE_INFINITY, waste: Number.POSITIVE_INFINITY };
  for (let x = 0; x <= heights.length - span; x++) {
    const slice = heights.slice(x, x + span);
    const y = Math.max(...slice);
    const waste = y * span - slice.reduce((sum, n) => sum + n, 0);
    if (waste < best.waste || (waste === best.waste && (y < best.y || (y === best.y && x < best.x)))) {
      best = { x, y, waste };
    }
  }
  return best;
}

function choosePlacement(
  p: PhotoWithExif,
  cols: number,
  heights: number[],
  salt: string,
): { x: number; y: number; span: number } {
  const wanted = desiredSpan(p, cols, salt);
  const allowed = allowedSpans(ratioOf(p), cols);
  const candidates = [...new Set([wanted, wanted - 1, wanted + 1, ...allowed])]
    .filter((span) => span >= 1 && span <= cols && allowed.includes(span));

  const EPS = 0.00001;
  let best = { x: 0, y: 0, span: 1, score: Number.POSITIVE_INFINITY };

  for (const span of candidates) {
    const window = bestWindow(heights, span);
    if (window.waste > EPS) continue;

    const scalePenalty = Math.abs(span - wanted) * 0.42;
    const heightPenalty = window.y * 0.015;
    const randomNudge = hash01(`${p.entry.id}-${salt}-${span}`) * 0.05;
    const score = scalePenalty + heightPenalty - randomNudge;
    if (score < best.score) best = { x: window.x, y: window.y, span, score };
  }

  if (best.score < Number.POSITIVE_INFINITY) return best;

  const y = Math.min(...heights);
  return { x: heights.indexOf(y), y, span: 1 };
}

export function makeLayout(photos: PhotoWithExif[], cols: number, salt: string): Layout {
  const heights = Array.from({ length: cols }, () => 0);
  const placements = new Map<string, Placement>();

  for (const p of photos) {
    const ratio = ratioOf(p);
    const { x, y, span } = choosePlacement(p, cols, heights, salt);
    const h = span / ratio;

    placements.set(p.entry.id, { x, y, w: span, h });
    for (let i = x; i < x + span; i++) {
      heights[i] = y + h;
    }
  }

  return {
    cols,
    height: Math.max(...heights, 1),
    placements,
  };
}
