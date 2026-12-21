import { createRng } from "../../radio/rng";
import type { KV } from "../../record/storage";

export const SKY_KEY = "sky2026";
export type SkyPoint = { x: number; y: number };
export type SkyMap = Record<string, SkyPoint>;

const ASPECT = 2.16; // 세로 화면(390x844)에서 y 비율을 x와 같은 길이로 맞추는 값
const MIN_DIST = 0.06;

const round = (p: SkyPoint): SkyPoint => ({ x: Math.round(p.x * 1000) / 1000, y: Math.round(p.y * 1000) / 1000 });
const dist = (a: SkyPoint, b: SkyPoint) => Math.hypot(a.x - b.x, (a.y - b.y) * ASPECT);

export function skyPointFor(key: string, existing: SkyMap): SkyPoint {
  const rng = createRng(`sky:${key}`);
  const others = Object.keys(existing).filter((k) => k !== key).map((k) => existing[k]);
  let cand: SkyPoint = { x: 0.5, y: 0.12 };
  for (let i = 0; i < 40; i++) {
    cand = { x: 0.12 + rng() * 0.76, y: 0.06 + rng() * 0.14 };
    if (others.every((o) => dist(o, cand) >= MIN_DIST)) break;
  }
  return round(cand);
}

function isPoint(v: unknown): v is SkyPoint {
  return !!v && typeof (v as SkyPoint).x === "number" && typeof (v as SkyPoint).y === "number";
}

export function loadSky(s: KV): SkyMap {
  try {
    const v = JSON.parse(s.getItem(SKY_KEY) || "{}");
    if (!v || typeof v !== "object" || Array.isArray(v)) return {};
    const out: SkyMap = {};
    Object.keys(v).forEach((k) => {
      if (isPoint(v[k])) out[k] = { x: v[k].x, y: v[k].y };
    });
    return out;
  } catch {
    return {};
  }
}

export function addLight(s: KV, key: string): { point: SkyPoint; isNew: boolean } {
  const map = loadSky(s);
  if (map[key]) return { point: map[key], isNew: false };
  const point = skyPointFor(key, map);
  map[key] = point;
  s.setItem(SKY_KEY, JSON.stringify(map));
  return { point, isNew: true };
}

type Listener = (bornKey: string | null) => void;
const listeners: Listener[] = [];

export function subscribeSky(fn: Listener): () => void {
  listeners.push(fn);
  return () => {
    const i = listeners.indexOf(fn);
    if (i >= 0) listeners.splice(i, 1);
  };
}

export function notifySky(bornKey: string | null = null): void {
  listeners.slice().forEach((fn) => fn(bornKey));
}
