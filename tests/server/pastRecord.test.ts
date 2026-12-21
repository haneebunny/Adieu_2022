import { describe, expect, it } from "vitest";
import { checkPastRecord, normalizeName, pickPastRecord, toCandidate } from "../../src/server/pastRecord";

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
