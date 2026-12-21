import { describe, expect, it, vi } from "vitest";
import { addLight, loadSky, notifySky, skyPointFor, subscribeSky } from "../../src/features/journal/sky/skyStore";
import type { KV } from "../../src/features/record/storage";

function memory(init: Record<string, string> = {}): KV {
  const data = { ...init };
  return { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = v; }, removeItem: (k) => { delete data[k]; } };
}

describe("skyStore", () => {
  it("같은 키와 같은 하늘이면 같은 위치", () => {
    expect(skyPointFor("answer1", {})).toEqual(skyPointFor("answer1", {}));
  });
  it("범위 안: x 0.12~0.88, y 0.06~0.20", () => {
    for (let i = 1; i <= 23; i++) {
      const p = skyPointFor(`answer${i}`, {});
      expect(p.x).toBeGreaterThanOrEqual(0.12);
      expect(p.x).toBeLessThanOrEqual(0.88);
      expect(p.y).toBeGreaterThanOrEqual(0.06);
      expect(p.y).toBeLessThanOrEqual(0.2);
    }
  });
  it("23개를 차례로 넣어도 가능한 한 겹치지 않는다", () => {
    const s = memory();
    for (let i = 1; i <= 23; i++) addLight(s, `answer${i}`);
    const pts = Object.values(loadSky(s));
    let close = 0;
    for (let i = 0; i < pts.length; i++)
      for (let j = i + 1; j < pts.length; j++)
        if (Math.hypot(pts[i].x - pts[j].x, (pts[i].y - pts[j].y) * 2.16) < 0.06) close++;
    expect(pts.length).toBe(23);
    expect(close).toBeLessThanOrEqual(2);
  });
  it("addLight는 저장하고, 두 번째는 isNew=false로 같은 위치", () => {
    const s = memory();
    const a = addLight(s, "answer1");
    const b = addLight(s, "answer1");
    expect(a.isNew).toBe(true);
    expect(b).toEqual({ point: a.point, isNew: false });
    expect(Object.keys(loadSky(s))).toEqual(["answer1"]);
  });
  it("깨진 값은 빈 하늘", () => {
    expect(loadSky(memory({ sky2026: "{bad" }))).toEqual({});
    expect(loadSky(memory({ sky2026: "[1,2]" }))).toEqual({});
  });
  it("구독과 해제", () => {
    const fn = vi.fn();
    const off = subscribeSky(fn);
    notifySky("answer3");
    off();
    notifySky("answer4");
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith("answer3");
  });
});
