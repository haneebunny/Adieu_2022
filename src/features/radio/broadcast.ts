import { skyPointFor, SkyMap } from "../journal/sky/skyStore";
import { ANSWER_COUNT } from "../record/constants";
import type { Segment } from "./radioScript";

/**
 * 한 번 탭에 보이는 단위. 목록 묶음(2-4-0, 2-4-1 …)만 여러 segment를 가진다.
 * bridge가 있으면 코너 사이 "잠시 후" Beat다(segments는 비어 있고, corner는 다음 코너). drama.withBridges가 만든다.
 */
export type Beat = { corner: number; segments: Segment[]; bridge?: string };

const LIST_ID = /^(\d+-\d+)-\d+$/;
const listGroup = (s: Segment): string | null => {
  if (s.kind !== "line") return null;
  const m = LIST_ID.exec(s.id);
  return m ? m[1] : null;
};

export function toBeats(segments: Segment[]): Beat[] {
  const out: Beat[] = [];
  let prevGroup: string | null = null;
  segments.forEach((s) => {
    const group = listGroup(s);
    if (group !== null && group === prevGroup) out[out.length - 1].segments.push(s);
    else out.push({ corner: s.corner, segments: [s] });
    prevGroup = group;
  });
  return out;
}

export function cornersOf(beats: Beat[]): number[] {
  const out: number[] = [];
  beats.forEach((b) => {
    if (out.indexOf(b.corner) < 0) out.push(b.corner);
  });
  return out;
}

/** `"…"` 안쪽만 quoted로 나눈다. 따옴표 문자는 바깥 조각에 남긴다. */
export function splitQuotes(text: string): Array<{ text: string; quoted: boolean }> {
  const parts = text.split('"');
  // 따옴표가 없거나 짝이 안 맞으면(조각 수가 짝수) 나누지 않는다
  if (parts.length < 3 || parts.length % 2 === 0) return [{ text, quoted: false }];
  const out: Array<{ text: string; quoted: boolean }> = [];
  parts.forEach((p, i) => {
    const quoted = i % 2 === 1;
    if (quoted) out.push({ text: p, quoted: true });
    else {
      const before = i > 0 ? '"' : "";
      const after = i < parts.length - 1 ? '"' : "";
      const t = before + p + after;
      if (t) out.push({ text: t, quoted: false });
    }
  });
  return out;
}

const hasAnswer = (v: unknown): boolean =>
  typeof v === "string" ? v.trim() !== "" : Array.isArray(v) ? v.length > 0 : false;

/** 기록의 답으로 하늘을 다시 만든다. 기기에 저장된 빛이 아니라서 공유받은 친구도 같은 하늘을 본다. */
export function skyFromAnswers(answers: Record<string, unknown>): SkyMap {
  const map: SkyMap = {};
  for (let i = 1; i <= ANSWER_COUNT; i++) {
    const key = `answer${i}`;
    if (answers && hasAnswer(answers[key])) map[key] = skyPointFor(key, map);
  }
  return map;
}

/**
 * listCount: 방송에 실제로 나온 명장면 목록(2-4-*) 줄 수. 그 줄마다 사진을 한 장씩 붙이고(최대 3장),
 * 붙이지 못한 사진은 더미 앞쪽으로 보내 한 장도 빠지지 않게 한다.
 */
export function photoPlan(
  photos: { main?: string; more?: string[] } | null,
  listCount: number
): { main: string | null; scenes: string[]; pile: string[] } {
  const more = ((photos && photos.more) || []).filter((p) => !!p);
  const n = Math.max(0, Math.min(3, listCount));
  return { main: (photos && photos.main) || null, scenes: more.slice(0, n), pile: more.slice(n) };
}

export function lightStyleFor(segmentId: string): "normal" | "warm" | "dim" {
  if (segmentId === "3-6") return "dim";
  // 안부 이름 줄과 「고마운 사람 차트」의 순위 칸(3-7-rank-N)
  if (/^3-[2-7]$/.test(segmentId) || /^3-7-rank-\d+$/.test(segmentId)) return "warm";
  return "normal";
}

/** 끝 화면 더미와 크게 보기 순서: 대표, 장면 사진, 나머지. 빈 값과 겹치는 주소는 한 번만 넣는다. */
export function allPhotos(plan: { main: string | null; scenes: string[]; pile: string[] }): string[] {
  const out: string[] = [];
  [plan.main, ...plan.scenes, ...plan.pile].forEach((src) => {
    if (src && out.indexOf(src) < 0) out.push(src);
  });
  return out;
}
