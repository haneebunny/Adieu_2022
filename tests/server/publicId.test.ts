import { describe, expect, it } from "vitest";
import { buildIdPrompt, createPublicId, fallbackPublicId, sanitizeAiId } from "../../src/server/publicId";

const fixed = (v: number) => () => v;

describe("publicId", () => {
  it("AI 응답을 소문자·숫자로 정리하고 4글자 접미사를 붙인다", () => {
    const id = sanitizeAiId("TofuKimchi_1004 is great", fixed(0.5))!;
    expect(id).toMatch(/^tofukimchi10[a-z0-9]{4}$/);
  });
  it("너무 짧으면 null", () => {
    expect(sanitizeAiId("ab!")).toBeNull();
  });
  it("대체 ID는 형용사+명사+4자리", () => {
    expect(fallbackPublicId(fixed(0))).toBe("sunnyotter0000");
  });
  it("프롬프트에 소울푸드가 들어간다", () => {
    const p = buildIdPrompt({ name: "지우", soulFood: "떡볶이", otherAnswers: ["버텼다"] });
    expect(p.user).toContain("소울푸드: 떡볶이");
  });
  it("AI가 실패하면 대체 ID", async () => {
    const id = await createPublicId(
      { name: "지우", soulFood: "", otherAnswers: [] },
      {
        complete: async () => {
          throw new Error("down");
        },
        isTaken: async () => false,
      }
    );
    expect(id).toMatch(/^[a-z]+\d{4}$/);
  });
  it("이미 쓰인 ID면 다른 ID를 고른다", async () => {
    const taken = new Set<string>();
    const first = await createPublicId(
      { name: "", soulFood: "", otherAnswers: [] },
      { complete: async () => "lattecat", isTaken: async () => false, rand: fixed(0.1) }
    );
    taken.add(first);
    const second = await createPublicId(
      { name: "", soulFood: "", otherAnswers: [] },
      { complete: async () => "lattecat", isTaken: async (id) => taken.has(id), rand: fixed(0.1) }
    );
    expect(second).not.toBe(first);
  });
});
