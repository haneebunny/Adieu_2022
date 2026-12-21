import { describe, expect, it } from "vitest";
import { stepSpring } from "../../src/features/journal/ink/spring";

describe("stepSpring", () => {
  it("1초 안에 목표에 수렴한다", () => {
    let s = { x: 0, y: 0, vx: 0, vy: 0 };
    for (let i = 0; i < 60; i++) s = stepSpring(s, 100, 50, 18, 2000, 16.7);
    expect(Math.abs(s.x - 100)).toBeLessThan(0.5);
    expect(Math.abs(s.y - 50)).toBeLessThan(0.5);
  });
  it("속도 상한을 넘지 않는다", () => {
    let s = { x: 0, y: 0, vx: 0, vy: 0 };
    for (let i = 0; i < 20; i++) {
      s = stepSpring(s, 5000, 0, 40, 760, 16.7);
      expect(Math.hypot(s.vx, s.vy)).toBeLessThanOrEqual(760.0001);
    }
  });
  it("dt는 50ms로 자른다", () => {
    const a = stepSpring({ x: 0, y: 0, vx: 0, vy: 0 }, 100, 0, 18, 2000, 50);
    const b = stepSpring({ x: 0, y: 0, vx: 0, vy: 0 }, 100, 0, 18, 2000, 500);
    expect(b).toEqual(a);
  });
});
