import { describe, expect, it } from "vitest";
import { foundMessage, parseFound } from "../../src/features/journal/pastFound";

describe("parseFound", () => {
  it("두 해를 꺼낸다", () => {
    expect(
      parseFound({
        ok: true,
        found: [
          { year: 2025, publicId: "new25a", date: "2025-12-28" },
          { year: 2024, publicId: "old24a" },
        ],
      }),
    ).toEqual({ recent: "new25a", date: "2025-12-28", older: "old24a" });
  });
  it("한 해만", () => {
    expect(parseFound({ found: [{ year: 2024, publicId: "old24a" }] })).toEqual({ recent: null, date: "", older: "old24a" });
    expect(parseFound({ found: [{ year: 2025, publicId: "new25a", date: "2025-12-28" }] })).toEqual({
      recent: "new25a",
      date: "2025-12-28",
      older: null,
    });
  });
  it("한글 2024 id도 받는다", () => {
    expect(parseFound({ ok: true, found: [{ year: 2024, publicId: "하니1234" }] })).toEqual({
      recent: null,
      date: "",
      older: "하니1234",
    });
  });
  it("없거나 형식이 틀리면 null", () => {
    expect(parseFound({})).toBeNull();
    expect(parseFound(null)).toBeNull();
    expect(parseFound({ found: [] })).toBeNull();
    expect(parseFound({ found: [{ year: 2024, publicId: "../x" }, { year: 2023, publicId: "abcd1234" }] })).toBeNull();
    // 예전 응답 모양({publicId, date})은 받지 않는다
    expect(parseFound({ ok: true, publicId: "new25a", date: "2025-12-28" })).toBeNull();
  });
});

describe("foundMessage", () => {
  it("둘 다", () => {
    expect(foundMessage({ recent: "a1234", date: "2025-12-28", older: "b1234" })).toBe(
      "2025년(12월 28일)과 2024년 기록을 찾았어요 ✦",
    );
  });
  it("2025만", () => {
    expect(foundMessage({ recent: "a1234", date: "2025-12-28", older: null })).toBe(
      "2025년 12월 28일에 쓴 작년 기록을 찾았어요 ✦",
    );
  });
  it("2024만", () => {
    expect(foundMessage({ recent: null, date: "", older: "b1234" })).toBe("2024년 기록을 찾았어요 ✦");
  });
  it("날짜를 모르면 날짜 없이", () => {
    expect(foundMessage({ recent: "a1234", date: "", older: null })).toBe("작년 기록을 찾았어요 ✦");
    expect(foundMessage({ recent: "a1234", date: "", older: "b1234" })).toBe("2025년과 2024년 기록을 찾았어요 ✦");
  });
});
