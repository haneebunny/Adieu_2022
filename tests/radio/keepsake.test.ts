import { describe, expect, it } from "vitest";
import {
  ellipsize,
  fitText,
  keepsakeData,
  kstDate,
  skyToCard,
  toDate,
  wrapLines,
} from "../../src/features/radio/keepsake";
import { skyFromAnswers } from "../../src/features/radio/broadcast";
import { sampleRecord } from "../../src/features/radio/sampleRecord";

/** 글자마다 폭 10(공백도 10) */
const fake = (t: string) => Array.from(t).length * 10;

describe("wrapLines", () => {
  it("한 줄에 들어가면 그대로", () => {
    expect(wrapLines(fake, "버텼다", 100, 2)).toEqual(["버텼다"]);
  });
  it("띄어쓰기에서 끊는다", () => {
    // "가나다 라마바" = 7글자(70). 폭 50이면 "가나다" / "라마바"
    expect(wrapLines(fake, "가나다 라마바", 50, 3)).toEqual(["가나다", "라마바"]);
  });
  it("긴 낱말은 글자 사이에서 끊는다", () => {
    expect(wrapLines(fake, "가나다라마바사아", 30, 5)).toEqual(["가나다", "라마바", "사아"]);
  });
  it("줄 수를 넘으면 마지막 줄을 말줄임한다", () => {
    const lines = wrapLines(fake, "가나다 라마바 사아자 차카타", 50, 2);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe("가나다");
    expect(lines[1].endsWith("…")).toBe(true);
    expect(fake(lines[1])).toBeLessThanOrEqual(50);
  });
  it("모든 줄이 폭 안에 있다", () => {
    const text = "다 잘하려고 애쓰지 않아도 하루는 굴러간다는 걸 알게 됐어";
    wrapLines(fake, text, 80, 10).forEach((l) => expect(fake(l)).toBeLessThanOrEqual(80));
  });
  it("공백을 정리하고 빈 글은 빈 배열", () => {
    expect(wrapLines(fake, "  가  나  ", 100, 2)).toEqual(["가 나"]);
    expect(wrapLines(fake, "   ", 100, 2)).toEqual([]);
  });
});

describe("ellipsize / fitText", () => {
  it("넘칠 때만 말줄임", () => {
    expect(ellipsize(fake, "가나다", 30)).toBe("가나다");
    expect(ellipsize(fake, "가나다라마", 30)).toBe("가나…");
  });
  it("들어가는 가장 큰 크기를 고른다", () => {
    const at = (size: number) => (t: string) => Array.from(t).length * size;
    // 6글자, 폭 100: 크기 20 → 120(2줄), 크기 16 → 96(1줄)
    expect(fitText(at, "가나다라마바", 100, 1, [20, 16, 12])).toEqual({ size: 16, lines: ["가나다라마바"] });
    const r = fitText(at, "가나다라마바사아자차카타파하", 40, 1, [20, 10]);
    expect(r.size).toBe(10);
    expect(r.lines).toHaveLength(1);
    expect(r.lines[0].endsWith("…")).toBe(true);
  });
});

describe("kstDate / toDate", () => {
  it("한국 시간으로 날짜를 쓴다", () => {
    expect(kstDate(new Date("2026-12-21T16:00:00Z"))).toBe("2026. 12. 22");
    expect(kstDate(new Date("2026-12-21T14:59:00Z"))).toBe("2026. 12. 21");
  });
  it("여러 모양의 시간을 읽는다", () => {
    const ms = Date.UTC(2026, 11, 22);
    expect(toDate(ms).getTime()).toBe(ms);
    expect(toDate({ seconds: ms / 1000 }).getTime()).toBe(ms);
    expect(toDate({ _seconds: ms / 1000 }).getTime()).toBe(ms);
    expect(toDate({ toDate: () => new Date(ms) }).getTime()).toBe(ms);
    expect(toDate("2026-12-22T00:00:00Z").getTime()).toBe(ms);
    expect(toDate("not a date")).toBeNull();
    expect(toDate(undefined)).toBeNull();
  });
});

describe("keepsakeData", () => {
  const now = new Date("2026-12-22T03:00:00Z");

  it("견본 기록에서 카드 내용을 고른다", () => {
    const rec = sampleRecord();
    const d = keepsakeData(rec, [], now);
    expect(d.name).toBe("지우");
    expect(d.title).toBe("버텼다");
    expect(d.song).toBe("밤산책 - 새벽 노래");
    expect(d.thanksTop).toBe("엄마");
    expect(d.date).toBe("2026. 12. 22");
    const map = skyFromAnswers(rec.answers);
    expect(d.sky).toEqual(Object.keys(map).map((k) => map[k]));
  });

  it("createdAt이 있으면 그 날짜를 쓴다", () => {
    const rec = { ...sampleRecord(), createdAt: { seconds: Date.UTC(2026, 11, 1, 1) / 1000 } };
    expect(keepsakeData(rec, [], now).date).toBe("2026. 12. 1");
  });

  it("신청곡이 비거나 '없음'이면 answer11의 첫 진짜 곡", () => {
    const base = sampleRecord();
    const rec = sampleRecord({ answers: { ...base.answers, answer10: "없는 것 같아...", answer11: ["딱히", "구름섬 - 첫눈"] } });
    expect(keepsakeData(rec, [], now).song).toBe("구름섬 - 첫눈");
  });

  it("고마운 사람은 '없음' 같은 항목을 건너뛴다", () => {
    const base = sampleRecord();
    const rec = sampleRecord({ answers: { ...base.answers, answer9: ["없음", "  ", "민지"] } });
    expect(keepsakeData(rec, [], now).thanksTop).toBe("민지");
  });

  it("비어 있거나 '없다'는 뜻인 항목은 빠진다", () => {
    const base = sampleRecord();
    const rec = sampleRecord({
      name: " ",
      answers: { ...base.answers, answer1: "글쎄...", answer10: "", answer11: [], answer9: ["없는 것 같아"] },
    });
    const d = keepsakeData(rec, [], now);
    expect("name" in d).toBe(false);
    expect("title" in d).toBe(false);
    expect("song" in d).toBe(false);
    expect("thanksTop" in d).toBe(false);
    expect(d.date).toBe("2026. 12. 22");
  });

  it("유튜브 주소는 신청곡으로 쓰지 않는다", () => {
    const base = sampleRecord();
    const rec = sampleRecord({ answers: { ...base.answers, answer10: "https://youtu.be/abc", answer11: ["윤슬밴드 - 여름 끝"] } });
    expect(keepsakeData(rec, [], now).song).toBe("윤슬밴드 - 여름 끝");
  });

  it("방송 중 생긴 빛을 더하고 같은 자리는 한 번만", () => {
    const rec = sampleRecord();
    const base = keepsakeData(rec, [], now).sky;
    const d = keepsakeData(rec, [base[0], { x: 0.5, y: 0.5 }], now);
    expect(d.sky).toHaveLength(base.length + 1);
    expect(d.sky[d.sky.length - 1]).toEqual({ x: 0.5, y: 0.5 });
  });
});

describe("skyToCard", () => {
  it("하늘 좌표를 카드 띠 안 픽셀로 옮긴다", () => {
    expect(skyToCard({ x: 0.5, y: 0.13 }, 1080, 200, 400)).toEqual({ x: 540, y: 400 });
    const far = skyToCard({ x: 2, y: 5 }, 1080, 200, 400);
    expect(far.x).toBeLessThanOrEqual(1080);
    expect(far.y).toBe(600);
  });
});
