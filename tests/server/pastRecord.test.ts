import { describe, expect, it } from "vitest";
import {
  checkOlderRecord,
  checkPastRecord,
  foundList,
  normalizeName,
  pastYearOf,
  pickPastRecord,
  pickPastRecords,
  toCandidate,
} from "../../src/server/pastRecord";

const at = (iso: string) => new Date(iso);

describe("checkPastRecord", () => {
  const base = { name: "김 지우", reflectionYear: null, createdAt: at("2025-12-28T10:00:00+09:00") };

  it("이름(공백 무시)과 기간이 맞으면 통과", () => {
    expect(checkPastRecord("김지우", base)).toBe(true);
    expect(checkPastRecord(" 김 지 우 ", base)).toBe(true);
  });
  it("이름이 다르면 실패", () => {
    expect(checkPastRecord("김지유", base)).toBe(false);
    expect(checkPastRecord("", base)).toBe(false);
  });
  it("2026 기록(reflectionYear 있음)은 실패", () => {
    expect(checkPastRecord("김지우", { ...base, reflectionYear: 2026 })).toBe(false);
  });
  it("기간 밖이면 실패", () => {
    expect(checkPastRecord("김지우", { ...base, createdAt: at("2025-10-31T23:59:00+09:00") })).toBe(false);
    expect(checkPastRecord("김지우", { ...base, createdAt: at("2026-04-01T00:00:00+09:00") })).toBe(false);
    expect(checkPastRecord("김지우", { ...base, createdAt: at("2026-03-31T23:59:00+09:00") })).toBe(true);
    expect(checkPastRecord("김지우", { ...base, createdAt: null })).toBe(false);
  });
});

describe("toCandidate", () => {
  it("Firestore Timestamp처럼 toDate가 있으면 변환한다", () => {
    const d = at("2025-12-28T10:00:00+09:00");
    const c = toCandidate({ name: "지우", createdAt: { toDate: () => d } });
    expect(c).toEqual({ name: "지우", reflectionYear: null, createdAt: d });
  });
  it("normalizeName은 모든 공백을 지운다", () => {
    expect(normalizeName(" 김\t지 우\n")).toBe("김지우");
  });
});

describe("pickPastRecord", () => {
  const row = (publicId: string, over: Record<string, any> = {}) => ({
    publicId,
    data: { name: "김 지우", createdAt: at("2025-12-28T10:00:00+09:00"), ...over },
  });

  it("맞는 이름이 없으면 null", () => {
    expect(pickPastRecord("박하늘", [row("abc123")])).toBeNull();
  });
  it("공백이 달라도 찾는다", () => {
    expect(pickPastRecord("김지우", [row("abc123")])?.publicId).toBe("abc123");
  });
  it("둘 이상이면 가장 최근 것", () => {
    const r = pickPastRecord("김지우", [
      row("old111", { createdAt: at("2025-11-20T10:00:00+09:00") }),
      row("new222", { createdAt: at("2026-01-05T10:00:00+09:00") }),
      row("mid333", { createdAt: at("2025-12-01T10:00:00+09:00") }),
    ]);
    expect(r?.publicId).toBe("new222");
  });
  it("2026 기록은 무시", () => {
    expect(pickPastRecord("김지우", [row("abc123", { reflectionYear: 2026 })])).toBeNull();
  });
  it("기간 밖은 무시", () => {
    expect(pickPastRecord("김지우", [row("abc123", { createdAt: at("2026-04-01T00:00:00+09:00") })])).toBeNull();
  });
  it("잘못된 publicId는 무시", () => {
    expect(pickPastRecord("김지우", [row("a!"), row("abc")])).toBeNull();
  });
});

describe("pastYearOf", () => {
  it("기간 안 createdAt이면 2025", () => {
    expect(pastYearOf({ name: "a", createdAt: at("2025-12-28T10:00:00+09:00") })).toBe(2025);
  });
  it("year === 2024(숫자)면 2024", () => {
    expect(pastYearOf({ name: "a", year: 2024 })).toBe(2024);
    expect(pastYearOf({ name: "a", year: "2024" })).toBeNull();
  });
  it("2026 기록이나 알 수 없는 문서는 null", () => {
    expect(pastYearOf({ name: "a", reflectionYear: 2026, createdAt: at("2025-12-28T10:00:00+09:00") })).toBeNull();
    expect(pastYearOf({ name: "a", reflectionYear: 2026, year: 2024 })).toBeNull();
    expect(pastYearOf({ name: "a", createdAt: at("2026-04-01T00:00:00+09:00") })).toBeNull();
    expect(pastYearOf({ name: "a" })).toBeNull();
  });
});

describe("checkOlderRecord", () => {
  it("이름과 year 2024가 맞으면 통과", () => {
    expect(checkOlderRecord("김지우", { name: "김 지우", year: 2024 })).toBe(true);
  });
  it("이름이 다르거나 2024가 아니면 실패", () => {
    expect(checkOlderRecord("김지유", { name: "김 지우", year: 2024 })).toBe(false);
    expect(checkOlderRecord("", { name: "", year: 2024 })).toBe(false);
    expect(checkOlderRecord("김지우", { name: "김 지우", createdAt: at("2025-12-28T10:00:00+09:00") })).toBe(false);
    expect(checkOlderRecord("김지우", { name: "김 지우", year: 2024, reflectionYear: 2026 })).toBe(false);
    expect(checkOlderRecord("김지우", null)).toBe(false);
  });
});

describe("pickPastRecords", () => {
  const r25 = (publicId: string, iso = "2025-12-28T10:00:00+09:00", name = "김 지우") => ({
    publicId,
    data: { name, createdAt: at(iso) },
  });
  const r24 = (publicId: string, name = "김 지우") => ({ publicId, data: { name, year: 2024 } });

  it("두 해를 함께 찾는다", () => {
    const r = pickPastRecords("김지우", [r24("old24a"), r25("new25a")]);
    expect(r[2025]).toEqual({ publicId: "new25a", createdAt: at("2025-12-28T10:00:00+09:00") });
    expect(r[2024]).toEqual({ publicId: "old24a" });
  });
  it("한 해만 있으면 그 해만", () => {
    expect(pickPastRecords("김지우", [r25("new25a")])).toEqual({ 2025: { publicId: "new25a", createdAt: at("2025-12-28T10:00:00+09:00") } });
    expect(pickPastRecords("김지우", [r24("old24a")])).toEqual({ 2024: { publicId: "old24a" } });
  });
  it("아무것도 없으면 빈 객체", () => {
    expect(pickPastRecords("박하늘", [r24("old24a"), r25("new25a")])).toEqual({});
    expect(pickPastRecords("김지우", [])).toEqual({});
  });
  it("2025는 가장 최근, 2024는 마지막 문서", () => {
    const r = pickPastRecords("김지우", [
      r25("a25old", "2025-11-20T10:00:00+09:00"),
      r24("first24"),
      r25("b25new", "2026-01-05T10:00:00+09:00"),
      r24("last24"),
      r25("c25mid", "2025-12-01T10:00:00+09:00"),
    ]);
    expect(r[2025].publicId).toBe("b25new");
    expect(r[2024].publicId).toBe("last24");
  });
  it("한글 음절+숫자 2024 id도 찾는다", () => {
    expect(pickPastRecords("김지우", [r24("하니1234"), r25("new25a")])).toEqual({
      2025: { publicId: "new25a", createdAt: at("2025-12-28T10:00:00+09:00") },
      2024: { publicId: "하니1234" },
    });
    expect(foundList(pickPastRecords("김지우", [r24("가나다1234")]))).toEqual([{ year: 2024, publicId: "가나다1234" }]);
  });
  it("다른 이름, 잘못된 publicId, 2026 기록은 무시", () => {
    const r = pickPastRecords("김지우", [
      r24("other24", "박하늘"),
      r24("a!"),
      { publicId: "now2026", data: { name: "김지우", reflectionYear: 2026, createdAt: at("2025-12-28T10:00:00+09:00") } },
    ]);
    expect(r).toEqual({});
  });
});

describe("foundList", () => {
  it("최근 해부터, 2025에는 KST 날짜를 붙인다", () => {
    expect(
      foundList({ 2024: { publicId: "old24a" }, 2025: { publicId: "new25a", createdAt: at("2025-12-28T23:30:00+09:00") } }),
    ).toEqual([
      { year: 2025, publicId: "new25a", date: "2025-12-28" },
      { year: 2024, publicId: "old24a" },
    ]);
  });
  it("UTC로는 전날이어도 KST 날짜를 쓴다", () => {
    expect(foundList({ 2025: { publicId: "new25a", createdAt: at("2025-12-27T16:00:00Z") } })).toEqual([
      { year: 2025, publicId: "new25a", date: "2025-12-28" },
    ]);
  });
  it("찾은 해만 넣는다", () => {
    expect(foundList({ 2024: { publicId: "old24a" } })).toEqual([{ year: 2024, publicId: "old24a" }]);
    expect(foundList({})).toEqual([]);
  });
});
