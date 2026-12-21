/** 이름으로 찾은 지난 기록. 2025는 previousPublicId, 2024는 olderPublicId로 저장된다. */
export type FoundPast = { recent: string | null; date: string; older: string | null };

const ID = /^[a-z0-9]{4,32}$/i;
const idOrNull = (v: unknown) => (typeof v === "string" && ID.test(v) ? v : null);

/** `/api/past-record/find` 응답에서 해마다 publicId를 꺼낸다. 하나도 없으면 null. */
export function parseFound(json: unknown): FoundPast | null {
  const list = json && Array.isArray((json as { found?: unknown }).found) ? (json as { found: unknown[] }).found : [];
  const out: FoundPast = { recent: null, date: "", older: null };
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const f = item as { year?: unknown; publicId?: unknown; date?: unknown };
    const id = idOrNull(f.publicId);
    if (!id) continue;
    if (f.year === 2025 && !out.recent) {
      out.recent = id;
      out.date = typeof f.date === "string" ? f.date : "";
    } else if (f.year === 2024 && !out.older) {
      out.older = id;
    }
  }
  return out.recent || out.older ? out : null;
}

function monthDay(date: string): { y: string; m: number; d: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || "");
  return m ? { y: m[1], m: Number(m[2]), d: Number(m[3]) } : null;
}

/** 첫 화면에 띄우는 "찾았어요" 문구. 날짜를 모르면(저장된 상태에서 돌아온 경우) 날짜를 뺀다. */
export function foundMessage(f: FoundPast): string {
  const day = monthDay(f.date);
  if (f.recent && f.older) {
    return day ? `2025년(${day.m}월 ${day.d}일)과 2024년 기록을 찾았어요 ✦` : "2025년과 2024년 기록을 찾았어요 ✦";
  }
  if (f.recent) return day ? `${day.y}년 ${day.m}월 ${day.d}일에 쓴 작년 기록을 찾았어요 ✦` : "작년 기록을 찾았어요 ✦";
  if (f.older) return "2024년 기록을 찾았어요 ✦";
  return "";
}
