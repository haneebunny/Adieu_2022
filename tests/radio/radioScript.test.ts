import { describe, expect, it } from "vitest";
import { buildRadioScript, Segment } from "../../src/features/radio/radioScript";
import { normalizeAnswers } from "../../src/features/record/normalize";
import { sampleRecord, SAMPLE_OLDER_RAW, SAMPLE_PAST_RAW, SAMPLE_RADIO_AI } from "../../src/features/radio/sampleRecord";
import { cornersOf, toBeats } from "../../src/features/radio/broadcast";
import { CORNER_TITLES } from "../../src/features/radio/scriptText";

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

  it("행운인 줄 알았다는 답은 행운으로 단정하지 않는다", () => {
    for (const seed of ["seed", "a1", "b2", "c3"]) {
      const r = sampleRecord();
      r.answers.answer2 = "그 우연이 행운인 줄 알았어.";
      const s = buildRadioScript(r, null, null, seed);
      expect(ids(s)).toContain("2-1-turn");
      expect(ids(s)).toContain("2-2-turn");
      expect(ids(s)).not.toContain("2-1");
      expect(ids(s)).not.toContain("2-2");
      expect(texts(s)).not.toContain("행운이 주소를");
      expect(texts(s)).not.toContain("도착한 행운");
    }
  });

  it("보통 행운 답은 그대로 2-1, 2-2", () => {
    const s = buildRadioScript(sampleRecord(), null, null, "seed");
    expect(ids(s)).toContain("2-1");
    expect(ids(s)).toContain("2-2");
    expect(ids(s)).not.toContain("2-2-turn");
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

describe("AI 줄 끼우기", () => {
  const past = () => normalizeAnswers(SAMPLE_PAST_RAW);
  const older = () => normalizeAnswers(SAMPLE_OLDER_RAW);
  const withAi = (over = {}) => sampleRecord({ radioAi: SAMPLE_RADIO_AI, ...over });
  const stripAi = (s: Segment[]) => s.filter((x) => !x.id.startsWith("ai-"));

  it("ai가 없으면(null·undefined) 대본이 그대로다", () => {
    for (const seed of ["a", "seed", "sunnyotter1234"]) {
      const base = buildRadioScript(sampleRecord(), past(), older(), seed);
      expect(buildRadioScript(sampleRecord({ radioAi: undefined }), past(), older(), seed)).toEqual(base);
      expect(base.some((x) => x.id.startsWith("ai-") || x.corner === 10)).toBe(false);
    }
  });

  it("ai가 있어도 대본 줄과 문장은 그대로고 ai 줄만 늘어난다", () => {
    for (const seed of ["a", "seed", "sunnyotter1234"]) {
      const base = buildRadioScript(sampleRecord(), past(), older(), seed);
      expect(stripAi(buildRadioScript(withAi(), past(), older(), seed))).toEqual(base);
    }
  });

  it("ai-{n}은 코너의 마지막 text 줄 뒤, player·share보다 앞", () => {
    const s = buildRadioScript(withAi(), past(), older(), "seed");
    for (let n = 1; n <= 9; n++) {
      const i = ids(s).indexOf(`ai-${n}`);
      expect(i).toBeGreaterThan(0);
      expect(s[i].corner).toBe(n);
      expect((s[i] as { text: string }).text).toBe(SAMPLE_RADIO_AI.corners[String(n)]);
    }
    // 4코너: 마지막 text 줄(4-5) 바로 뒤
    expect(ids(s)[ids(s).indexOf("ai-4") - 1]).toBe("4-5");
    // 9코너: 끝인사(9-8)와 공유 버튼이 끝에 남는다
    const nine = ids(s.filter((x) => x.corner === 9));
    expect(nine.slice(-3)).toEqual(["ai-9", "9-8", "9-share"]);
  });

  it("player 뒤에 text 줄이 없으면 ai 한마디가 player 앞에 온다", () => {
    const r = withAi();
    r.answers.answer11 = [];
    const four = ids(buildRadioScript(r, null, null, "seed").filter((x) => x.corner === 4));
    expect(four).toEqual(["4-1", "4-2", "4-3", "ai-4", "4-player"]);
  });

  it("흐름 줄은 8코너 끝에 순서대로", () => {
    const s = buildRadioScript(withAi(), past(), older(), "seed");
    const eight = ids(s.filter((x) => x.corner === 8));
    expect(eight.slice(-4)).toEqual(["ai-8", "ai-flow-0", "ai-flow-1", "ai-flow-2"]);
    expect(eight[eight.length - 5]).toBe("8-3-both");
  });

  it("「DJ의 편지」는 10번 코너로 9코너 바로 앞", () => {
    const s = buildRadioScript(withAi(), past(), older(), "seed");
    const letter = s.filter((x) => x.corner === 10);
    expect(ids(letter)).toEqual(SAMPLE_RADIO_AI.letter.map((_, i) => `ai-letter-${i}`));
    const firstNine = s.findIndex((x) => x.corner === 9);
    const lastLetter = s.map((x) => x.corner).lastIndexOf(10);
    expect(lastLetter).toBe(firstNine - 1);
    expect(CORNER_TITLES[10]).toBe("DJ의 편지");
    const corners = cornersOf(toBeats(s));
    expect(corners).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 10, 9]);
    // 편지 줄은 목록 묶음이 아니라 한 줄씩 Beat가 된다
    expect(toBeats(letter).length).toBe(SAMPLE_RADIO_AI.letter.length);
  });

  it("없는 코너의 ai 줄은 건너뛴다(8코너가 없으면 한마디와 흐름 모두)", () => {
    const s = buildRadioScript(withAi(), null, null, "seed");
    expect(ids(s)).not.toContain("ai-8");
    expect(ids(s).some((id) => id.startsWith("ai-flow-"))).toBe(false);
    expect(cornersOf(toBeats(s))).toEqual([1, 2, 3, 4, 5, 6, 7, 10, 9]);
  });

  it("편지가 비면 10번 코너도 없고, 없는 코너 키는 무시한다", () => {
    const s = buildRadioScript(
      sampleRecord({ radioAi: { corners: { "2": "둘" }, letter: [], flow: [] } }),
      null,
      null,
      "seed"
    );
    expect(s.filter((x) => x.id.startsWith("ai-")).map((x) => x.id)).toEqual(["ai-2"]);
    expect(s.some((x) => x.corner === 10)).toBe(false);
  });
});
