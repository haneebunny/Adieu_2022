import { describe, expect, it } from "vitest";
import { createRng } from "../../src/features/radio/rng";

describe("createRng", () => {
  it("같은 시드는 같은 수열", () => {
    const a = createRng("sunnyotter1234");
    const b = createRng("sunnyotter1234");
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
  it("다른 시드는 다른 수열", () => {
    expect(createRng("a")()).not.toBe(createRng("b")());
  });
  it("0 이상 1 미만", () => {
    const r = createRng("x");
    for (let i = 0; i < 100; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});
