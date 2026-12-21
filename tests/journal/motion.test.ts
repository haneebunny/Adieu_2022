import { describe, expect, it } from "vitest";
import { CATCH_UP_AFTER, CATCH_UP_KEEP, catchUpCount, glyphDuration, NB, revealPercent, springParams, strokeCount, strokeTarget, travelTime } from "../../src/features/journal/ink/motion";

const mid = () => 0.5; // 편차 1.0배

describe("motion", () => {
  it("글자당 시간", () => {
    expect(glyphDuration("가", "script", mid)).toBe(85);
    expect(glyphDuration("a", "script", mid)).toBe(68);
    expect(glyphDuration("?", "script", mid)).toBe(55);
    expect(glyphDuration(NB, "script", mid)).toBe(60);
    expect(glyphDuration("가", "typing", mid)).toBe(120);
    expect(glyphDuration("a", "typing", mid)).toBe(90);
  });
  it("편차는 ±10%", () => {
    expect(glyphDuration("가", "script", () => 0)).toBeCloseTo(76.5);
    expect(glyphDuration("가", "script", () => 1)).toBeCloseTo(93.5);
  });
  it("스프링 값", () => {
    expect(springParams("script", true)).toEqual({ w: 40, cap: 760 });
    expect(springParams("script", false)).toEqual({ w: 18, cap: 900 });
    expect(springParams("typing", true)).toEqual({ w: 30, cap: 520 });
    expect(springParams("typing", false)).toEqual({ w: 13, cap: 760 });
  });
  it("이동 시간", () => {
    expect(travelTime(10, "script")).toBe(0);
    expect(travelTime(100, "script")).toBe(160);
    expect(travelTime(500, "script")).toBe(180);
    expect(travelTime(100, "typing")).toBe(240);
    expect(travelTime(500, "typing")).toBe(280);
  });
  it("획 수와 목표점", () => {
    expect(strokeCount("가")).toBe(3);
    expect(strokeCount("a")).toBe(1);
    const r = { l: 100, t: 50, w: 20, h: 30 };
    const start = strokeTarget(r, 0, 3, 0);
    expect(start.x).toBeCloseTo(100.8, 1);
    expect(start.y).toBeCloseTo(50 + 30 * 0.66, 5);
    const end = strokeTarget(r, 1, 3, 0);
    expect(end.x).toBeGreaterThan(118);
  });
  it("드러남 %는 반딧불 위치와 시간 중 큰 값, -10~112", () => {
    const r = { l: 0, t: 0, w: 100, h: 20 };
    expect(revealPercent(50, r, 0)).toBe(58);
    expect(revealPercent(0, r, 1)).toBe(100);
    expect(revealPercent(-1000, r, 0)).toBe(-10);
    expect(revealPercent(1000, r, 1)).toBe(112);
  });
});

describe("붙여넣기 따라잡기", () => {
  it("밀린 글자가 6개 이하면 그대로, 넘으면 끝 2글자만 남긴다", () => {
    expect(CATCH_UP_AFTER).toBe(6);
    expect(CATCH_UP_KEEP).toBe(2);
    expect(catchUpCount(0)).toBe(0);
    expect(catchUpCount(6)).toBe(0);
    expect(catchUpCount(7)).toBe(5);
    expect(catchUpCount(43)).toBe(41);
  });
});
