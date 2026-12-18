import { describe, expect, it } from "vitest";
import { isSameAnswer, normalizeForCompare, overlap } from "../../src/features/radio/compareAnswers";

describe("compareAnswers", () => {
  it("공백·대소문자·기호를 무시한다", () => {
    expect(normalizeForCompare(" 밤산책 - 새벽 노래! ")).toBe("밤산책새벽노래");
    expect(isSameAnswer("IU - Night", "iu night")).toBe(true);
  });
  it("포함 관계면 같다고 본다", () => {
    expect(isSameAnswer("떡볶이", "엽기 떡볶이")).toBe(true);
  });
  it("짧은 쪽이 1글자면 포함 판정을 하지 않는다", () => {
    expect(isSameAnswer("책", "책상 정리")).toBe(false);
    expect(isSameAnswer("책", "책")).toBe(true);
  });
  it("빈 값은 같지 않다", () => {
    expect(isSameAnswer("", "")).toBe(false);
    expect(isSameAnswer("러닝", "")).toBe(false);
  });
  it("overlap은 올해 목록에서 겹친 항목을 돌려준다", () => {
    expect(overlap(["윤슬밴드 - 여름 끝", "오래된 노래"], ["밤산책 - 새벽 노래", "윤슬밴드 – 여름 끝"])).toEqual([
      "윤슬밴드 – 여름 끝",
    ]);
    expect(overlap([], ["a"])).toEqual([]);
  });
});
