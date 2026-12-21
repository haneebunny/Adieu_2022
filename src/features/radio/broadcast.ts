import { skyPointFor, SkyMap } from "../journal/sky/skyStore";
import type { Segment } from "./radioScript";

/** 한 번 탭에 보이는 단위. 목록 묶음(2-4-0, 2-4-1 …)만 여러 segment를 가진다. */
export type Beat = { corner: number; segments: Segment[] };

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
  for (let i = 1; i <= 23; i++) {
    const key = `answer${i}`;
    if (answers && hasAnswer(answers[key])) map[key] = skyPointFor(key, map);
  }
  return map;
}

export function photoPlan(
  photos: { main?: string; more?: string[] } | null
): { main: string | null; scenes: string[]; pile: string[] } {
  const more = ((photos && photos.more) || []).filter((p) => !!p);
  return { main: (photos && photos.main) || null, scenes: more.slice(0, 3), pile: more.slice(3) };
}

export function lightStyleFor(segmentId: string): "normal" | "warm" | "dim" {
  if (segmentId === "3-6") return "dim";
  if (/^3-[2-7]$/.test(segmentId)) return "warm";
  return "normal";
}
