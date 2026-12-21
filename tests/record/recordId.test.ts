import { describe, expect, it } from "vitest";
import { endingCreditHref, isRecordId } from "../../src/features/record/recordId";

describe("isRecordId", () => {
  it("영문·숫자와 한글 음절+숫자 id를 받는다", () => {
    expect(isRecordId("sunnyotter1234")).toBe(true);
    expect(isRecordId("abcd1234")).toBe(true);
    expect(isRecordId("하니1234")).toBe(true);
    expect(isRecordId("가나다1234")).toBe(true);
  });
  it("모양이 틀리면 받지 않는다", () => {
    expect(isRecordId("abc")).toBe(false);
    expect(isRecordId("../x1234")).toBe(false);
    expect(isRecordId("하니 1234")).toBe(false);
    expect(isRecordId("ㅎㄴ1234")).toBe(false);
    expect(isRecordId("a".repeat(33))).toBe(false);
    expect(isRecordId(null)).toBe(false);
  });
});

describe("endingCreditHref", () => {
  it("한글 id는 인코딩하고, 풀면 원래 id가 된다", () => {
    const href = endingCreditHref("하니1234");
    expect(href).toBe("/river/ending_credit/%ED%95%98%EB%8B%881234");
    expect(decodeURIComponent(href.split("/").pop())).toBe("하니1234");
  });
  it("영문 id는 그대로", () => {
    expect(endingCreditHref("old1234")).toBe("/river/ending_credit/old1234");
  });
});
