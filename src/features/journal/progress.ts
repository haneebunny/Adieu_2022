import { loadStoredPhotos, toPhotos } from "../photoUpload/photoStorage";
import { MIN_MORE } from "../photoUpload/uploadQueue";
import type { KV } from "../record/storage";
import { ChapterNo, Question, questionsOf } from "./questions";

export const PASSED_KEY = "journalPassed2026";

function listCount(q: Question): number {
  return q.kind.type === "list" ? q.kind.count : 1;
}

export function readAnswer(s: KV, q: Question): string | string[] {
  const raw = s.getItem(q.key) || "";
  if (q.kind.type === "text") return raw;
  let arr: unknown[] = [];
  try {
    const parsed = raw ? JSON.parse(raw) : [];
    arr = Array.isArray(parsed) ? parsed : [raw];
  } catch {
    arr = raw ? [raw] : [];
  }
  return Array.from({ length: listCount(q) }, (_, i) => (typeof arr[i] === "string" ? (arr[i] as string) : ""));
}

export function saveAnswer(s: KV, q: Question, v: string | string[]): void {
  if (q.kind.type === "text") {
    s.setItem(q.key, typeof v === "string" ? v : v.join(" "));
    return;
  }
  const arr = Array.isArray(v) ? v : [v];
  s.setItem(q.key, JSON.stringify(Array.from({ length: listCount(q) }, (_, i) => arr[i] || "")));
}

export function isAnswered(s: KV, q: Question): boolean {
  const v = readAnswer(s, q);
  return Array.isArray(v) ? v.some((x) => x.trim() !== "") : v.trim() !== "";
}

export function loadPassed(s: KV): string[] {
  try {
    const parsed = JSON.parse(s.getItem(PASSED_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function markPassed(s: KV, key: string): void {
  const list = loadPassed(s);
  if (list.indexOf(key) < 0) s.setItem(PASSED_KEY, JSON.stringify(list.concat(key)));
}

export function chapterStatus(s: KV, ch: ChapterNo): { answered: boolean[]; passedAll: boolean } {
  const passed = loadPassed(s);
  const qs = questionsOf(ch);
  return { answered: qs.map((q) => isAnswered(s, q)), passedAll: qs.every((q) => passed.indexOf(q.key) >= 0) };
}

export function resumeIndex(s: KV, ch: ChapterNo): number {
  const passed = loadPassed(s);
  const i = questionsOf(ch).findIndex((q) => passed.indexOf(q.key) < 0);
  return i < 0 ? 0 : i;
}

export function afterQuestion(ch: ChapterNo, index: number): string {
  if (index + 1 < questionsOf(ch).length) return `/river/${ch}?q=${index + 1}`;
  return ch < 5 ? `/river/${ch + 1}` : "/river/6";
}

/* 앞 질문으로 가는 주소. 1장 첫 질문에는 앞이 없다 */
export function beforeQuestion(ch: ChapterNo, index: number): string | null {
  if (index > 0) return `/river/${ch}?q=${index - 1}`;
  if (ch > 1) {
    const prev = (ch - 1) as ChapterNo;
    return `/river/${prev}?q=${questionsOf(prev).length - 1}`;
  }
  return null;
}

export function photosComplete(s: KV): boolean {
  const photos = toPhotos(loadStoredPhotos(s));
  return !!photos && photos.more.length >= MIN_MORE;
}

export function resumeHref(s: KV): string {
  for (const ch of [1, 2, 3, 4, 5] as ChapterNo[]) {
    if (!chapterStatus(s, ch).passedAll) return `/river/${ch}`;
  }
  return photosComplete(s) ? "/river/end" : "/river/6";
}
