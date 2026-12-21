export const PAST_WINDOW_FROM = new Date("2025-11-01T00:00:00+09:00");
export const PAST_WINDOW_TO = new Date("2026-04-01T00:00:00+09:00");

export type PastCandidate = { name: string; reflectionYear: number | null; createdAt: Date | null };

export function normalizeName(name: string): string {
  return (name || "").normalize("NFC").replace(/\s+/g, "");
}

/** 작년(2025) 기록으로 연결해도 되는지 판단한다. 실패 이유는 밖으로 드러내지 않는다. */
export function checkPastRecord(inputName: string, c: PastCandidate): boolean {
  const input = normalizeName(inputName);
  if (!input || input !== normalizeName(c.name)) return false;
  if (c.reflectionYear !== null) return false;
  if (!c.createdAt) return false;
  const time = c.createdAt.getTime();
  return time >= PAST_WINDOW_FROM.getTime() && time < PAST_WINDOW_TO.getTime();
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

/** 이름이 맞는 작년 기록 중 가장 최근 것을 고른다. 없으면 null. */
export function pickPastRecord(
  inputName: string,
  rows: Array<{ publicId: string; data: Record<string, any> }>,
): { publicId: string; createdAt: Date } | null {
  let best: { publicId: string; createdAt: Date } | null = null;
  for (const row of rows) {
    if (typeof row.publicId !== "string" || !/^[a-z0-9]{4,32}$/i.test(row.publicId)) continue;
    const candidate = toCandidate(row.data);
    if (!checkPastRecord(inputName, candidate)) continue;
    if (!best || candidate.createdAt.getTime() > best.createdAt.getTime()) {
      best = { publicId: row.publicId, createdAt: candidate.createdAt };
    }
  }
  return best;
}
