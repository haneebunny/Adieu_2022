import { isRecordId } from "../features/record/recordId";

export const PAST_WINDOW_FROM = new Date("2025-11-01T00:00:00+09:00");
export const PAST_WINDOW_TO = new Date("2026-04-01T00:00:00+09:00");
/** 2024 기록은 createdAt이 없고 `year: 2024`(숫자)로 구분한다. */
export const OLDER_YEAR = 2024;


export type PastYear = 2025 | 2024;
export type PastCandidate = { name: string; reflectionYear: number | null; createdAt: Date | null };
export type PastRecords = { 2025?: { publicId: string; createdAt: Date }; 2024?: { publicId: string } };

export function normalizeName(name: string): string {
  return (name || "").normalize("NFC").replace(/\s+/g, "");
}

/** 지난 기록 id 검사(한글 2024 id 포함). 규칙은 recordId.ts 한 곳에 둔다. */
export const isPublicId = isRecordId;

function sameName(inputName: string, name: string): boolean {
  const input = normalizeName(inputName);
  return !!input && input === normalizeName(name);
}

function inWindow(createdAt: Date | null): boolean {
  if (!createdAt) return false;
  const time = createdAt.getTime();
  return time >= PAST_WINDOW_FROM.getTime() && time < PAST_WINDOW_TO.getTime();
}

/** 작년(2025) 기록으로 연결해도 되는지 판단한다. 실패 이유는 밖으로 드러내지 않는다. */
export function checkPastRecord(inputName: string, c: PastCandidate): boolean {
  if (!sameName(inputName, c.name)) return false;
  if (c.reflectionYear !== null) return false;
  return inWindow(c.createdAt);
}

export function toCandidate(data: Record<string, any>): PastCandidate {
  const ts = data.createdAt;
  const createdAt = ts && typeof ts.toDate === "function" ? ts.toDate() : ts instanceof Date ? ts : null;
  return {
    name: typeof data.name === "string" ? data.name : "",
    reflectionYear: typeof data.reflectionYear === "number" ? data.reflectionYear : null,
    createdAt,
  };
}

/** 문서가 어느 해의 지난 기록인지. 2026 기록(reflectionYear 있음)이나 알 수 없는 문서는 null. */
export function pastYearOf(data: Record<string, any>): PastYear | null {
  if (!data || typeof data.reflectionYear === "number") return null;
  if (data.year === OLDER_YEAR) return 2024;
  return inWindow(toCandidate(data).createdAt) ? 2025 : null;
}

/** 2년 전(2024) 기록으로 연결해도 되는지 판단한다. */
export function checkOlderRecord(inputName: string, data: Record<string, any>): boolean {
  if (!data || !sameName(inputName, typeof data.name === "string" ? data.name : "")) return false;
  return pastYearOf(data) === 2024;
}

type Row = { publicId: string; data: Record<string, any> };

/** 이름이 맞는 2025·2024 기록을 해마다 하나씩 고른다. 2025는 가장 최근, 2024는 문서 순서상 마지막. */
export function pickPastRecords(inputName: string, rows: Row[]): PastRecords {
  const out: PastRecords = {};
  for (const row of rows) {
    if (!isPublicId(row.publicId) || !row.data) continue;
    if (!sameName(inputName, typeof row.data.name === "string" ? row.data.name : "")) continue;
    const year = pastYearOf(row.data);
    if (year === 2024) {
      out[2024] = { publicId: row.publicId };
    } else if (year === 2025) {
      const createdAt = toCandidate(row.data).createdAt;
      if (!out[2025] || createdAt.getTime() > out[2025].createdAt.getTime()) {
        out[2025] = { publicId: row.publicId, createdAt };
      }
    }
  }
  return out;
}

/** 이름이 맞는 작년 기록 중 가장 최근 것을 고른다. 없으면 null. */
export function pickPastRecord(inputName: string, rows: Row[]): { publicId: string; createdAt: Date } | null {
  let best: { publicId: string; createdAt: Date } | null = null;
  for (const row of rows) {
    if (!isPublicId(row.publicId)) continue;
    const candidate = toCandidate(row.data);
    if (!checkPastRecord(inputName, candidate)) continue;
    if (!best || candidate.createdAt.getTime() > best.createdAt.getTime()) {
      best = { publicId: row.publicId, createdAt: candidate.createdAt };
    }
  }
  return best;
}

export type FoundRecord = { year: 2025; publicId: string; date: string } | { year: 2024; publicId: string };

export function kstDate(d: Date): string {
  return new Date(d.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** find API 응답의 found 목록. 찾은 해만, 최근 해부터. */
export function foundList(picked: PastRecords): FoundRecord[] {
  const out: FoundRecord[] = [];
  if (picked[2025]) out.push({ year: 2025, publicId: picked[2025].publicId, date: kstDate(picked[2025].createdAt) });
  if (picked[2024]) out.push({ year: 2024, publicId: picked[2024].publicId });
  return out;
}
