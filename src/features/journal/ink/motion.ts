export const NB = " ";
export type WriteSpeed = "script" | "typing";
export type Rect = { l: number; t: number; w: number; h: number };

const PUNCT = /[?!.,~]/;

export function isHangul(ch: string): boolean {
  const c = ch.charCodeAt(0);
  return c >= 0xac00 && c <= 0xd7a3;
}

export function glyphDuration(ch: string, speed: WriteSpeed, rand: () => number = Math.random): number {
  const jitter = 0.9 + rand() * 0.2;
  if (ch === NB || ch === " ") return 60;
  if (PUNCT.test(ch)) return speed === "script" ? 55 : 60;
  const base = isHangul(ch) ? (speed === "script" ? 85 : 120) : speed === "script" ? 68 : 90;
  return base * jitter;
}

export function springParams(speed: WriteSpeed, touching: boolean): { w: number; cap: number } {
  if (speed === "script") return touching ? { w: 40, cap: 760 } : { w: 18, cap: 900 };
  return touching ? { w: 30, cap: 520 } : { w: 13, cap: 760 };
}

export function travelTime(gap: number, speed: WriteSpeed): number {
  if (gap <= 14) return 0;
  return speed === "script" ? Math.min(180, 50 + gap * 1.1) : Math.min(280, 80 + gap * 1.6);
}

export function strokeCount(ch: string): number {
  return isHangul(ch) ? 3 : 1;
}

export function strokeTarget(r: Rect, u: number, strokes: number, phase: number): { x: number; y: number; lift: number } {
  return {
    x: r.l + r.w * (0.04 + 0.92 * u) + Math.sin(u * Math.PI * strokes * 2 + phase) * 1.1,
    y: r.t + r.h * (0.66 - 0.24 * Math.abs(Math.sin(u * Math.PI * strokes + phase * 0.3))),
    lift: 0.9 * Math.max(0, Math.sin(u * Math.PI * strokes * 2)),
  };
}

export function revealPercent(penX: number, r: Rect, u: number): number {
  const byPen = ((penX - r.l) / r.w) * 100 + 8;
  const byTime = ((u - 0.2) / 0.8) * 100;
  return Math.max(-10, Math.min(112, Math.max(byPen, byTime)));
}

/* 붙여넣기처럼 한꺼번에 들어온 글자가 밀리면, 끝의 몇 글자만 반딧불이 쓰고 나머지는 바로 보여 준다 */
export const CATCH_UP_AFTER = 6;
export const CATCH_UP_KEEP = 2;
export function catchUpCount(backlog: number): number {
  return backlog > CATCH_UP_AFTER ? backlog - CATCH_UP_KEEP : 0;
}
