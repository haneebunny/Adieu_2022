import { describe, expect, it } from "vitest";
import { cornersOf, toBeats } from "../../src/features/radio/broadcast";
import {
  awayOffset,
  bridgeText,
  dialX,
  FREQ_FROM,
  FREQ_TO,
  isBridge,
  isLetterBeat,
  LETTER_BRIDGES,
  scatterOffset,
  stagger,
  tunedFrequency,
  withBridges,
} from "../../src/features/radio/drama";
import { buildRadioScript } from "../../src/features/radio/radioScript";
import type { Segment } from "../../src/features/radio/radioScript";
import { sampleRecord, SAMPLE_RADIO_AI } from "../../src/features/radio/sampleRecord";
import { CORNER_TITLES } from "../../src/features/radio/scriptText";

const line = (corner: number, id: string): Segment => ({ corner, id, kind: "line", text: id });

describe("withBridges", () => {
  const beats = toBeats([
    line(1, "1-1"),
    line(1, "1-2"),
    line(2, "2-4-0"),
    line(2, "2-4-1"),
    line(3, "3-1"),
    line(10, "ai-letter-0"),
    line(10, "ai-letter-1"),
    line(9, "9-8"),
  ]);
  const out = withBridges(beats, CORNER_TITLES, "seed1");

  it("코너가 바뀌는 자리마다 브리지 하나, 맨 앞에는 없다", () => {
    expect(out.map((b) => (isBridge(b) ? `B${b.corner}` : b.segments[0].id))).toEqual([
      "1-1",
      "1-2",
      "B2",
      "2-4-0",
      "B3",
      "3-1",
      "B10",
      "ai-letter-0",
      "ai-letter-1",
      "B9",
      "9-8",
    ]);
  });

  it("브리지는 다음 코너 이름을 읽고, segments가 비어 있다", () => {
    const b2 = out[2];
    expect(b2.segments).toEqual([]);
    expect(b2.bridge).toBe(bridgeText(CORNER_TITLES[2]));
    expect(b2.bridge).toBe("잠시 후 — 행운과 최고의 순간");
  });

  it("편지 코너 앞만 변주 문구이고, 시드가 같으면 같다", () => {
    const letter = out[6].bridge;
    const allowed = LETTER_BRIDGES.map((v) => v.replace("{title}", CORNER_TITLES[10]));
    expect(allowed).toContain(letter);
    expect(withBridges(beats, CORNER_TITLES, "seed1")[6].bridge).toBe(letter);
    const seen = new Set(["a", "b", "c", "d", "e", "f", "g", "h"].map((s) => withBridges(beats, CORNER_TITLES, s)[6].bridge));
    expect(seen.size).toBeGreaterThan(1);
  });

  it("코너 수(n / N)는 브리지가 있어도 같다", () => {
    expect(cornersOf(out)).toEqual(cornersOf(beats));
  });

  it("코너 다시 듣기(같은 코너만 거르기)에는 그 코너 앞 브리지가 함께 온다", () => {
    const only3 = out.filter((b) => b.corner === 3);
    expect(only3.map((b) => isBridge(b))).toEqual([true, false]);
  });

  it("이미 브리지가 있으면 또 끼우지 않는다", () => {
    expect(withBridges(out, CORNER_TITLES, "seed1")).toHaveLength(out.length);
  });

  it("isLetterBeat는 편지 줄만, 편지 앞 브리지는 아니다", () => {
    expect(isLetterBeat(out[6])).toBe(false);
    expect(isLetterBeat(out[7])).toBe(true);
    expect(isLetterBeat(out[3])).toBe(false);
    expect(isLetterBeat(undefined)).toBe(false);
  });

  it("실제 대본: 코너 경계마다 하나씩, 편지 코너 앞에 변주", () => {
    const record = sampleRecord({ radioAi: SAMPLE_RADIO_AI });
    const beats2 = toBeats(buildRadioScript(record, null, null, record.publicId)).filter(
      (b) => b.segments[0].kind !== "share"
    );
    const bridged = withBridges(beats2, CORNER_TITLES, record.publicId);
    const corners = cornersOf(beats2);
    expect(bridged.filter(isBridge)).toHaveLength(corners.length - 1);
    expect(bridged[0]).toBe(beats2[0]);
    expect(bridged[bridged.length - 1]).toBe(beats2[beats2.length - 1]);
    const letterBridge = bridged.filter((b) => isBridge(b) && b.corner === 10)[0];
    expect(letterBridge.bridge).not.toMatch(/^잠시 후/);
  });
});

describe("tunedFrequency", () => {
  it("19.87에서 시작해 20.26에서 멈춘다", () => {
    expect(tunedFrequency(0)).toBe(FREQ_FROM.toFixed(2));
    expect(tunedFrequency(1)).toBe(FREQ_TO.toFixed(2));
    expect(tunedFrequency(2)).toBe("20.26");
    expect(tunedFrequency(-1)).toBe("19.87");
  });
  it("가는 동안 줄지 않는다", () => {
    let last = 0;
    for (let t = 0; t <= 1; t += 0.05) {
      const v = Number(tunedFrequency(t));
      expect(v).toBeGreaterThanOrEqual(last);
      last = v;
    }
  });
});

describe("dialX", () => {
  it("눈금을 폭 안에 고르게 둔다", () => {
    expect(dialX(0, 9, 160)).toBe(0);
    expect(dialX(8, 9, 160)).toBe(160);
    expect(dialX(4, 9, 160)).toBe(80);
  });
  it("범위를 벗어나면 끝에 붙고, 하나뿐이면 가운데", () => {
    expect(dialX(-3, 5, 100)).toBe(0);
    expect(dialX(9, 5, 100)).toBe(100);
    expect(dialX(0, 1, 100)).toBe(50);
  });
});

describe("빛 연출 자리", () => {
  it("awayOffset은 하늘 자리에서 바깥으로 화면 밖까지 민다", () => {
    const left = awayOffset(0.1, 0.45, "a");
    expect(left.dx).toBeLessThan(-500);
    const up = awayOffset(0.5, 0.05, "b");
    expect(up.dy).toBeLessThan(-500);
    const mid = awayOffset(0.5, 0.45, "c");
    expect(Math.hypot(mid.dx, mid.dy)).toBeGreaterThan(540);
  });

  it("scatterOffset은 짧고 위쪽이다", () => {
    ["answer1", "radio-1-1", "x"].forEach((k) => {
      const s = scatterOffset(k);
      expect(Math.abs(s.dx)).toBeLessThanOrEqual(30);
      expect(s.dy).toBeLessThan(0);
      expect(s.dy).toBeGreaterThanOrEqual(-80);
    });
  });

  it("stagger는 모두 다른 지연이고 total 안에 든다", () => {
    const keys = Array.from({ length: 20 }, (_, i) => `answer${i}`);
    const d = stagger(keys, 1600);
    const values = keys.map((k) => d[k]);
    expect(new Set(values).size).toBe(20);
    expect(Math.max(...values)).toBeLessThanOrEqual(1600);
    expect(Math.min(...values)).toBe(0);
    expect(stagger(["only"], 1600)).toEqual({ only: 0 });
  });
});
