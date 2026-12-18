import { describe, expect, it } from "vitest";
import { extractPublicId } from "../../src/features/pastLink/extractPublicId";

describe("extractPublicId", () => {
  it("결과 링크에서 ID를 꺼낸다", () => {
    expect(extractPublicId("https://adieu.example/river/ending_credit/tofukimchi1004ab")).toBe("tofukimchi1004ab");
    expect(extractPublicId("adieu.example/river/ending_credit/lattecat777x?utm=1#top")).toBe("lattecat777x");
    expect(extractPublicId("https://adieu.example/river/ending_credit/lattecat777x/")).toBe("lattecat777x");
  });
  it("ID만 넣어도 된다", () => {
    expect(extractPublicId("  lattecat777x ")).toBe("lattecat777x");
  });
  it("형식이 아니면 null", () => {
    expect(extractPublicId("")).toBeNull();
    expect(extractPublicId("한글아이디")).toBeNull();
    expect(extractPublicId("ab")).toBeNull();
    expect(extractPublicId("a".repeat(33))).toBeNull();
  });
});
