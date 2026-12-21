import { describe, expect, it } from "vitest";
import { buildRadioScript, Segment } from "../../src/features/radio/radioScript";
import { normalizeAnswers } from "../../src/features/record/normalize";
import { sampleRecord, SAMPLE_OLDER_RAW, SAMPLE_PAST_RAW } from "../../src/features/radio/sampleRecord";

const ids = (s: Segment[]) => s.map((x) => x.id);
const texts = (s: Segment[]) => s.filter((x) => x.kind === "line").map((x) => (x as { text: string }).text).join("\n");

describe("buildRadioScript", () => {
  it("작년 기록이 없으면 8번 코너가 없고 첫 방송 클로징이 나온다", () => {
    const s = buildRadioScript(sampleRecord(), null, null, "seed");
    expect(s.some((x) => x.corner === 8)).toBe(false);
    expect(ids(s)).toContain("9-6-first");
    expect(ids(s)).not.toContain("9-6");
    expect(s[s.length - 1].kind).toBe("share");
  });

  it("같은 시드면 같은 대본", () => {
    const a = buildRadioScript(sampleRecord(), null, null, "sunnyotter1234");
    const b = buildRadioScript(sampleRecord(), null, null, "sunnyotter1234");
    expect(a).toEqual(b);
  });

  it("한 마디가 비면 빈 답 문장을 쓴다", () => {
    const r = sampleRecord();
    r.answers.answer1 = "";
    const s = buildRadioScript(r, null, null, "seed");
    expect(ids(s)).toContain("1-empty");
    expect(ids(s)).not.toContain("1-3");
  });

  it("최고의 순간은 항목 수만큼 나온다", () => {
    const r = sampleRecord();
    r.answers.answer3 = ["제주 여행", "이사"];
    const s = buildRadioScript(r, null, null, "seed");
    const list = s.filter((x) => x.id.startsWith("2-4-"));
    expect(list.map((x) => (x as { text: string }).text)).toEqual(['하나. "제주 여행"', '둘. "이사"']);
  });

  it("안부 코너가 모두 비면 빈 답 문장 하나만", () => {
    const r = sampleRecord();
    for (const k of ["answer4", "answer5", "answer6", "answer7", "answer8"]) r.answers[k] = "";
    r.answers.answer9 = [];
    const s = buildRadioScript(r, null, null, "seed").filter((x) => x.corner === 3);
    expect(ids(s)).toEqual(["3-empty"]);
  });

  it("가장 많이 들은 노래가 비면 TOP3 첫 곡을 플레이어에 쓴다", () => {
    const r = sampleRecord();
    r.answers.answer10 = "";
    const s = buildRadioScript(r, null, null, "seed");
    const player = s.find((x) => x.kind === "player") as { title: string; videoId: string | null };
    expect(player.title).toBe("윤슬밴드 - 여름 끝");
    expect(ids(s)).not.toContain("4-2");
  });

  it("노래가 하나도 없으면 플레이어 없이 빈 답 문장", () => {
    const r = sampleRecord();
    r.answers.answer10 = "";
    r.answers.answer11 = [];
    const s = buildRadioScript(r, null, null, "seed");
    expect(s.some((x) => x.kind === "player")).toBe(false);
    expect(ids(s)).toContain("4-empty");
  });

  it("조사를 못 고르는 답은 조사 없는 변형을 쓴다", () => {
    const r = sampleRecord();
    r.answers.answer15 = "Dune";
    for (const seed of ["a", "b", "c", "d", "e", "f"]) {
      const t = texts(buildRadioScript(r, null, null, seed));
      expect(t).toContain("Dune");
      expect(t).not.toMatch(/Dune[이가을를은는]/);
    }
  });

  it("작년 기록이 있으면 1년 전 오늘 코너와 비교 문장이 나온다", () => {
    const past = normalizeAnswers(SAMPLE_PAST_RAW);
    const s = buildRadioScript(sampleRecord({ previousPublicId: "old1234" }), past, null, "seed");
    const i = ids(s);
    expect(i).toContain("8-1");
    expect(i).toContain("8-word-diff");
    expect(i).toContain("8-song-same10");
    expect(i).toContain("8-top3-same");
    expect(i).toContain("8-book-same");
    expect(i).toContain("8-movie-diff");
    expect(i).toContain("8-food-same");
    expect(i).toContain("8-dare-same");
    expect(i).toContain("9-6");
    expect(i).not.toContain("9-6-first");
    expect(texts(s)).toContain("윤슬밴드 - 여름 끝");
  });

  it("비교할 문장이 하나도 없으면 8번 코너를 통째로 뺀다", () => {
    const r = sampleRecord();
    r.answers.answer15 = "";
    r.answers.answer17 = "";
    const s = buildRadioScript(r, normalizeAnswers({}), null, "seed");
    expect(s.some((x) => x.corner === 8)).toBe(false);
  });

  describe("2년 전(2024) 기록", () => {
    const past = () => normalizeAnswers(SAMPLE_PAST_RAW);
    const older = () => normalizeAnswers(SAMPLE_OLDER_RAW);
    const corner8 = (s: Segment[]) => ids(s.filter((x) => x.corner === 8));
    const oldIds = (s: Segment[]) => corner8(s).filter((id) => id.startsWith("8-old-"));

    it("둘 다 없으면 8번 코너가 없고 2년 전 줄도 없다", () => {
      const s = buildRadioScript(sampleRecord(), null, null, "seed");
      expect(corner8(s)).toEqual([]);
      expect(ids(s)).toContain("9-7-first");
      expect(texts(s)).not.toContain("2년 전");
    });

    it("2025만 있으면 지금과 같고 2년 전 줄은 없다", () => {
      const s = buildRadioScript(sampleRecord({ previousPublicId: "old1234" }), past(), null, "seed");
      const c8 = corner8(s);
      expect(c8[0]).toBe("8-1");
      expect(c8[c8.length - 1]).toBe("8-3");
      expect(oldIds(s)).toEqual([]);
      expect(ids(s)).toContain("9-7");
      expect(ids(s)).not.toContain("9-7-three");
    });

    it("둘 다 있으면 2025 비교 뒤에 2년 전 줄이 붙는다", () => {
      const s = buildRadioScript(
        sampleRecord({ previousPublicId: "old1234", olderPublicId: "older2024" }),
        past(),
        older(),
        "seed"
      );
      const c8 = corner8(s);
      expect(c8[0]).toBe("8-1");
      expect(c8).toContain("8-word-diff");
      // SAMPLE_OLDER_RAW: 한 마디는 다르고, 첫 곡은 올해 목록에 있고, 소울푸드는 다르다
      expect(oldIds(s)).toEqual(["8-old-word", "8-old-song-still", "8-old-food"]);
      // 2025 비교가 모두 끝난 뒤, 닫는 줄 바로 앞에 2년 전 줄이 온다
      expect(c8.slice(-4)).toEqual(["8-old-word", "8-old-song-still", "8-old-food", "8-3-both"]);
      const t = texts(s);
      expect(t).toContain('"걸었다"');
      expect(t).toContain('"윤슬밴드 - 여름 끝"');
      expect(t).toContain('"김밥"');
      expect(ids(s)).toContain("9-7-three");
      expect(ids(s)).not.toContain("9-7");
    });

    it("2024만 있으면 2년 전 소개와 2년 전 줄만 나온다", () => {
      for (const seed of ["seed", "a", "b"]) {
        const s = buildRadioScript(sampleRecord({ olderPublicId: "older2024" }), null, older(), seed);
        const c8 = corner8(s);
        expect(c8).toEqual(["8-1-older", "8-old-word", "8-old-song-still", "8-old-food", "8-3-older"]);
        expect(ids(s)).toContain("9-6");
        expect(ids(s)).toContain("9-7-older");
        expect(ids(s)).not.toContain("9-6-first");
      }
      const intro = buildRadioScript(sampleRecord({ olderPublicId: "older2024" }), null, older(), "seed").find(
        (x) => x.id === "8-1-older"
      ) as { text: string };
      expect(intro.text).toMatch(/2024년/);
    });

    it("2년 전 줄은 데이터가 있는 것만, 같은 답이면 같은 답 문장", () => {
      const r = sampleRecord({ olderPublicId: "older2024" });
      const o = normalizeAnswers({ answer1: "버텼다", answer19: "떡볶이" });
      const s = buildRadioScript(r, null, o, "seed");
      expect(oldIds(s)).toEqual(["8-old-word-same", "8-old-food-same"]);
    });

    it("2024 기록이 비어 있고 2025도 없으면 8번 코너를 뺀다", () => {
      const s = buildRadioScript(sampleRecord({ olderPublicId: "older2024" }), null, normalizeAnswers({}), "seed");
      expect(corner8(s)).toEqual([]);
    });
  });
});
