/* 라디오 극적 연출(브리지·편지·방송 종료·시작·다이얼)에 쓰는 순수 함수. 화면 코드는 Radio.tsx가 맡는다. */
import type { Beat } from "./broadcast";
import { LETTER_CORNER } from "./radioScript";
import { createRng } from "./rng";

/** 브리지가 다음 줄로 저절로 넘어가기까지 */
export const BRIDGE_MS = 1200;

/** 편지 코너 앞에서만 쓰는 브리지 문구. {title}은 코너 이름이다. */
export const LETTER_BRIDGES = ["광고 없이 바로 갑니다 — {title}", "오늘은 광고 대신 — {title}", "음악 잠시 줄이고 — {title}"];

export const bridgeText = (title: string) => `잠시 후 — ${title}`;

export const isBridge = (b: Beat | undefined): boolean => !!b && typeof b.bridge === "string";
export const isLetterBeat = (b: Beat | undefined): boolean => !!b && !isBridge(b) && b.corner === LETTER_CORNER;

/**
 * 코너가 바뀌는 자리마다 브리지 Beat를 끼운다. 브리지의 corner는 다음 코너라서 위쪽 `n / N`과 코너 다시 듣기가 그대로다.
 * 맨 앞(첫 코너)에는 넣지 않는다. 편지 코너 앞 문구만 시드로 2~3개 중에서 고른다.
 */
export function withBridges(beats: Beat[], titles: Record<number, string>, seed: string): Beat[] {
  const rng = createRng(`${seed}:bridge`);
  const out: Beat[] = [];
  beats.forEach((b, i) => {
    const prev = beats[i - 1];
    if (prev && !isBridge(prev) && !isBridge(b) && prev.corner !== b.corner) {
      const title = titles[b.corner] || "";
      const text =
        b.corner === LETTER_CORNER
          ? LETTER_BRIDGES[Math.floor(rng() * LETTER_BRIDGES.length) % LETTER_BRIDGES.length].replace("{title}", title)
          : bridgeText(title);
      out.push({ corner: b.corner, segments: [], bridge: text });
    }
    out.push(b);
  });
  return out;
}

/** 주파수 맞추기: t(0~1)에 따라 19.87에서 20.26으로. 끝은 천천히 붙는다. */
export const FREQ_FROM = 19.87;
export const FREQ_TO = 20.26;
export function tunedFrequency(t: number): string {
  const c = Math.max(0, Math.min(1, t));
  const e = 1 - Math.pow(1 - c, 3);
  return (FREQ_FROM + (FREQ_TO - FREQ_FROM) * e).toFixed(2);
}

/** 다이얼 바늘의 x(px). 눈금이 count개, 폭 width 안에 고르게. 하나뿐이면 가운데. */
export function dialX(index: number, count: number, width: number): number {
  if (count <= 1) return width / 2;
  const i = Math.max(0, Math.min(count - 1, index));
  return Math.round((i * width) / (count - 1));
}

export function hashKey(key: string): number {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** 시작 연출 전에 빛이 숨어 있는 자리: 하늘 자리에서 화면 밖 바깥쪽으로 distance px. */
export function awayOffset(x: number, y: number, key: string, distance = 560): { dx: number; dy: number } {
  let vx = x - 0.5;
  let vy = y - 0.45;
  const len = Math.sqrt(vx * vx + vy * vy);
  if (len < 0.05) {
    const a = ((hashKey(key) % 360) * Math.PI) / 180;
    vx = Math.cos(a);
    vy = Math.sin(a);
  } else {
    vx /= len;
    vy /= len;
  }
  return { dx: Math.round(vx * distance), dy: Math.round(vy * distance) };
}

/** 방송 종료 때 빛이 흩어지는 짧은 거리(위쪽으로 조금 치우친다) */
export function scatterOffset(key: string): { dx: number; dy: number } {
  const h = hashKey(key);
  return { dx: (h % 61) - 30, dy: -(30 + ((h >> 6) % 50)) };
}

/** 빛이 하나씩 꺼지는 순서와 지연(ms). 열쇠의 해시 순서라 매번 같고, 전체가 total 안에 든다. */
export function stagger(keys: string[], total: number, maxStep = 160): Record<string, number> {
  const order = keys.slice().sort((a, b) => hashKey(a) - hashKey(b) || (a < b ? -1 : 1));
  const step = order.length > 1 ? Math.min(maxStep, total / (order.length - 1)) : 0;
  const out: Record<string, number> = {};
  order.forEach((k, i) => (out[k] = Math.round(i * step)));
  return out;
}
