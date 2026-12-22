import { describe, expect, it } from "vitest";
import { createPublicId, fallbackPublicId } from "../../src/server/publicId";

const fixed = (v: number) => () => v;

describe("publicId", () => {
  it("아이디는 형용사+명사+4자리", () => {
    expect(fallbackPublicId(fixed(0))).toBe("sunnyotter0000");
    expect(fallbackPublicId()).toMatch(/^[a-z]+\d{4}$/);
  });
  it("AI 없이 만든다", async () => {
    const id = await createPublicId({ isTaken: async () => false, rand: fixed(0.1) });
    expect(id).toBe(fallbackPublicId(fixed(0.1)));
  });
  it("이미 쓰인 ID면 다른 ID를 고른다", async () => {
    const taken = new Set<string>();
    const first = await createPublicId({ isTaken: async () => false, rand: fixed(0.1) });
    taken.add(first);
    const second = await createPublicId({ isTaken: async (id) => taken.has(id), rand: fixed(0.1) });
    expect(second).not.toBe(first);
    expect(second).toMatch(/^[a-z]+\d{4}$/);
  });
  it("다섯 번 모두 쓰인 ID면 실패", async () => {
    await expect(createPublicId({ isTaken: async () => true })).rejects.toThrow("could not allocate publicId");
  });
});
