/**
 * 기념 카드 「오늘의 방송표」의 순수한 부분: 카드에 넣을 내용 고르기, 날짜, 글자 줄바꿈, 빛 위치.
 * DOM을 쓰지 않아서 테스트할 수 있다. 그리기는 KeepsakeCard.tsx가 한다.
 */
import type { SkyPoint } from "../journal/sky/skyStore";
import { asList, asText } from "../record/normalize";
import { isNonAnswer } from "../record/nonAnswer";
import type { ReflectionRecord } from "../record/types";
import { skyFromAnswers } from "./broadcast";

export type KeepsakeData = {
  name?: string;
  /** 올해의 한 마디(answer1) */
  title?: string;
  /** 신청곡(answer10, 없으면 answer11 첫 곡) */
  song?: string;
  /** 고마운 사람 1위(answer9의 첫 진짜 답) */
  thanksTop?: string;
  /** "2026. 12. 22"(한국 시간) */
  date: string;
  /** 0~1 정규화 좌표. 답으로 만든 하늘 + 방송 중 생긴 빛 */
  sky: SkyPoint[];
};

const isUrl = (t: string) => /^https?:\/\//i.test(t);

/** 빈 답·"없는 것 같아" 같은 답·주소는 카드에 넣지 않는다 */
function real(t: string): string | undefined {
  const s = (t || "").trim();
  if (!s || isNonAnswer(s) || isUrl(s)) return undefined;
  return s;
}

function firstReal(list: string[]): string | undefined {
  for (const item of list) {
    const r = real(item);
    if (r) return r;
  }
  return undefined;
}

/** Date, ISO 문자열, 밀리초, Firestore Timestamp({seconds}·{_seconds}·toDate())를 Date로. 못 읽으면 null */
export function toDate(v: unknown): Date | null {
  if (v == null) return null;
  let d: Date | null = null;
  if (v instanceof Date) d = v;
  else if (typeof v === "string" || typeof v === "number") d = new Date(v);
  else if (typeof v === "object") {
    const o = v as { seconds?: unknown; _seconds?: unknown; toDate?: unknown };
    if (typeof o.toDate === "function") {
      try {
        const r = (o.toDate as () => unknown)();
        if (r instanceof Date) d = r;
      } catch {
        d = null;
      }
    } else if (typeof o.seconds === "number") d = new Date(o.seconds * 1000);
    else if (typeof o._seconds === "number") d = new Date(o._seconds * 1000);
  }
  return d && !isNaN(d.getTime()) ? d : null;
}

/** 한국 시간 날짜 "2026. 12. 22" */
export function kstDate(d: Date): string {
  const k = new Date(d.getTime() + 9 * 3600 * 1000);
  return `${k.getUTCFullYear()}. ${k.getUTCMonth() + 1}. ${k.getUTCDate()}`;
}

/** 같은 자리의 빛은 한 번만 */
function mergeSky(base: SkyPoint[], extra: SkyPoint[]): SkyPoint[] {
  const out: SkyPoint[] = [];
  base.concat(extra || []).forEach((p) => {
    if (!p || typeof p.x !== "number" || typeof p.y !== "number" || isNaN(p.x) || isNaN(p.y)) return;
    if (out.some((o) => Math.abs(o.x - p.x) < 0.002 && Math.abs(o.y - p.y) < 0.002)) return;
    out.push({ x: p.x, y: p.y });
  });
  return out;
}

export function keepsakeData(record: ReflectionRecord, extraLights: SkyPoint[] = [], now: Date = new Date()): KeepsakeData {
  const answers = (record && record.answers) || {};
  const created = toDate((record as unknown as { createdAt?: unknown }).createdAt);
  const skyMap = skyFromAnswers(answers);
  const out: KeepsakeData = {
    date: kstDate(created || now),
    sky: mergeSky(
      Object.keys(skyMap).map((k) => skyMap[k]),
      extraLights
    ),
  };
  const name = ((record && record.name) || "").trim();
  if (name) out.name = name;
  const title = real(asText(answers.answer1));
  if (title) out.title = title;
  const song = real(asText(answers.answer10)) || firstReal(asList(answers.answer11));
  if (song) out.song = song;
  const thanks = firstReal(asList(answers.answer9));
  if (thanks) out.thanksTop = thanks;
  return out;
}

export type Measure = (text: string) => number;

/** 맨 끝을 잘라 "…"를 붙여 maxWidth 안에 넣는다 */
export function ellipsize(measure: Measure, text: string, maxWidth: number): string {
  const chars = Array.from(text);
  let line = chars.join("");
  if (measure(line) <= maxWidth) return line;
  while (chars.length > 0) {
    chars.pop();
    line = chars.join("").replace(/\s+$/, "") + "…";
    if (measure(line) <= maxWidth) return line;
  }
  return "…";
}

/**
 * 글자를 maxWidth 폭으로 줄바꿈한다. 가능하면 띄어쓰기에서 끊고, 한 낱말이 너무 길면 글자 사이에서 끊는다.
 * maxLines를 넘으면 마지막 줄을 "…"로 줄인다. measure는 ctx.measureText(t).width 같은 함수다.
 */
export function wrapLines(measure: Measure, text: string, maxWidth: number, maxLines: number): string[] {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  if (!clean || maxLines < 1) return [];
  const lines: string[] = [];
  let line = "";
  const chars = Array.from(clean);
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (line === "" && ch === " ") continue;
    const next = line + ch;
    if (measure(next) <= maxWidth || line === "") {
      line = next;
      continue;
    }
    // 넘친다: 줄 안에 띄어쓰기가 있으면 거기서 끊고 뒷부분을 다음 줄로 넘긴다
    const sp = line.lastIndexOf(" ");
    if (ch !== " " && sp > 0) {
      lines.push(line.slice(0, sp));
      line = line.slice(sp + 1) + ch;
    } else {
      lines.push(line.replace(/\s+$/, ""));
      line = ch === " " ? "" : ch;
    }
  }
  if (line.trim()) lines.push(line.trim());
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  const rest = lines.slice(maxLines - 1).join(" ");
  kept[maxLines - 1] = ellipsize(measure, rest + "…", maxWidth);
  return kept;
}

/**
 * 큰 글자부터 줄여 가며 maxLines 안에 말줄임 없이 들어가는 첫 크기를 고른다.
 * 어느 크기도 안 되면 가장 작은 크기로 말줄임한다. measureAt(size)(text)는 그 크기의 폭.
 */
export function fitText(
  measureAt: (size: number) => Measure,
  text: string,
  maxWidth: number,
  maxLines: number,
  sizes: number[]
): { size: number; lines: string[] } {
  for (const size of sizes) {
    const m = measureAt(size);
    const lines = wrapLines(m, text, maxWidth, Number.MAX_SAFE_INTEGER);
    if (lines.length <= maxLines) return { size, lines };
  }
  const size = sizes[sizes.length - 1];
  return { size, lines: wrapLines(measureAt(size), text, maxWidth, maxLines) };
}

/** 카드 하늘 띠 안의 픽셀 위치. 하늘 빛은 화면 위쪽(y 0.06~0.2)에 모여 있어서 띠 높이에 맞게 늘린다 */
export const SKY_Y_SPAN = 0.26;
export function skyToCard(p: SkyPoint, width: number, bandTop: number, bandHeight: number): { x: number; y: number } {
  const x = Math.min(0.96, Math.max(0.04, p.x)) * width;
  const y = bandTop + Math.min(1, Math.max(0, p.y / SKY_Y_SPAN)) * bandHeight;
  return { x, y };
}
