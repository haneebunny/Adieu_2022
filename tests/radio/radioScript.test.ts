import { describe, expect, it } from "vitest";
import { buildRadioScript, Segment } from "../../src/features/radio/radioScript";
import { normalizeAnswers } from "../../src/features/record/normalize";
import { sampleRecord, SAMPLE_OLDER_RAW, SAMPLE_PAST_RAW, SAMPLE_RADIO_AI } from "../../src/features/radio/sampleRecord";
import { cornersOf, toBeats } from "../../src/features/radio/broadcast";
import { CORNER_TITLES } from "../../src/features/radio/scriptText";
import { sanitizeRadioAi } from "../../src/features/record/radioAi";
import type { ReflectionRecord } from "../../src/features/record/types";
import { createHash } from "crypto";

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
  const textOf = (s: Segment[], id: string) => (s.find((x) => x.id === id) as { text: string }).text;

  it("ai가 없으면(null·undefined) 대본이 그대로다", () => {
    for (const seed of ["a", "seed", "sunnyotter1234"]) {
      const base = buildRadioScript(sampleRecord(), past(), older(), seed);
      expect(buildRadioScript(sampleRecord({ radioAi: undefined }), past(), older(), seed)).toEqual(base);
      expect(base.some((x) => x.id.startsWith("ai-") || x.corner === 10)).toBe(false);
    }
  });

  // 영상 카드·AI 끼어드는 말을 넣기 전 대본(JSON)의 sha256 앞 16자리. AI가 없으면 한 글자도 바뀌지 않아야 한다.
  const BEFORE: Record<string, string> = {
    "a|00": "7896cdc3b32ec695",
    "a|10": "c3f5ae541ad96434",
    "a|11": "695a7954c5740c11",
    "a|01": "24468aa466ee50c9",
    "seed|00": "bfcb274266034ac1",
    "seed|10": "4a11c67457e7be41",
    "seed|11": "afbfe3a0bd9147f4",
    "seed|01": "3570e7778c69a478",
    "sunnyotter1234|00": "c4ae384d8b61d38d",
    "sunnyotter1234|10": "7d103b99b6a351a2",
    "sunnyotter1234|11": "688f7ee403e64ecf",
    "sunnyotter1234|01": "b60f5535cd3f6faf",
    "x9|00": "56d6078b3d621383",
    "x9|10": "741c31ce2e2fd06a",
    "x9|11": "0c4b9bfa8af5aaf7",
    "x9|01": "ba1937522532dd73"
  };
  it("ai가 없으면 이전 대본과 바이트 단위로 같다", () => {
    for (const key of Object.keys(BEFORE)) {
      const [seed, flags] = key.split("|");
      const s = buildRadioScript(sampleRecord(), flags[0] === "1" ? past() : null, flags[1] === "1" ? older() : null, seed);
      expect(createHash("sha256").update(JSON.stringify(s)).digest("hex").slice(0, 16), key).toBe(BEFORE[key]);
    }
  });

  it("ai가 있어도 대본 줄과 문장은 그대로고 ai 줄만 늘어난다", () => {
    for (const seed of ["a", "seed", "sunnyotter1234"]) {
      const base = buildRadioScript(sampleRecord(), past(), older(), seed);
      expect(stripAi(buildRadioScript(withAi(), past(), older(), seed))).toEqual(base);
    }
  });

  it("ai-{n}-{i}는 코너의 마지막 text 줄 뒤, player·share보다 앞", () => {
    const s = buildRadioScript(withAi(), past(), older(), "seed");
    for (let n = 1; n <= 9; n++) {
      const lines = SAMPLE_RADIO_AI.corners[String(n)] as string[];
      lines.forEach((text, k) => {
        const i = ids(s).indexOf(`ai-${n}-${k}`);
        expect(i).toBeGreaterThan(0);
        expect(s[i].corner).toBe(n);
        expect((s[i] as { text: string }).text).toBe(text);
      });
    }
    // 4코너: 마지막 text 줄(4-5) 바로 뒤
    expect(ids(s)[ids(s).indexOf("ai-4-0") - 1]).toBe("4-5");
    // 5코너: 두 줄이 이어서
    const five = ids(s.filter((x) => x.corner === 5));
    expect(five.slice(-3)).toEqual(["5-5", "ai-5-0", "ai-5-1"]);
    // 9코너: 끝인사(9-8)와 공유 버튼이 끝에 남는다
    const nine = ids(s.filter((x) => x.corner === 9));
    expect(nine.slice(-3)).toEqual(["ai-9-0", "9-8", "9-share"]);
  });

  it("예전 모양(코너마다 문자열 하나, notes 없음)도 그대로 읽는다", () => {
    const old = { corners: { "2": "둘", "9": "아홉" }, letter: ["편지"], flow: [] as string[] };
    for (const radioAi of [old, sanitizeRadioAi(old)]) {
      const s = buildRadioScript(sampleRecord({ radioAi }), null, null, "seed");
      expect(s.filter((x) => x.id.startsWith("ai-")).map((x) => x.id)).toEqual(["ai-2-0", "ai-letter-0", "ai-9-0"]);
      expect(textOf(s, "ai-2-0")).toBe("둘");
    }
  });

  it("끼어드는 말은 그 답을 처음 읽은 줄 바로 뒤에 온다", () => {
    const s = ids(buildRadioScript(withAi(), past(), older(), "seed"));
    const after = (id: string) => s[s.indexOf(id) - 1];
    expect(after("ai-note-answer2")).toBe("2-1");
    expect(after("ai-note-answer6")).toBe("3-4");
    expect(after("ai-note-answer12")).toBe("5-2");
    expect(after("ai-note-answer19")).toBe("6-1");
    expect(after("ai-note-answer22")).toBe("6-4");
    // 목록 답은 마지막 항목 뒤, 목록 Beat와 묶이지 않는다
    expect(after("ai-note-answer3")).toBe("2-4-2");
    const beats = toBeats(buildRadioScript(withAi(), past(), older(), "seed"));
    const list = beats.find((b) => b.segments[0].id === "2-4-0");
    expect(list && list.segments.map((x) => x.id)).toEqual(["2-4-0", "2-4-1", "2-4-2"]);
    // 같은 답에 한 번만
    expect(s.filter((id) => id === "ai-note-answer2").length).toBe(1);
  });

  it("두 영상이 같으면 5-23 뒤에 두 답의 말이 차례로", () => {
    const r = sampleRecord({
      radioAi: { corners: {}, notes: { answer13: "열셋", answer12: "열둘" }, letter: [], flow: [] },
    });
    r.answers.answer13 = r.answers.answer12;
    const s = ids(buildRadioScript(r, null, null, "seed"));
    expect(s.slice(s.indexOf("5-23"), s.indexOf("5-23") + 3)).toEqual(["5-23", "ai-note-answer12", "ai-note-answer13"]);
  });

  it("읽지 않은 답의 끼어드는 말은 건너뛴다", () => {
    const r = sampleRecord({
      radioAi: { corners: {}, notes: { answer8: "못 한 연락", answer20: "문자", answer5: "팀장님" }, letter: [], flow: [] },
    });
    r.answers.answer8 = "";
    r.answers.answer20 = "";
    const s = ids(buildRadioScript(r, null, null, "seed"));
    expect(s.filter((id) => id.startsWith("ai-"))).toEqual(["ai-note-answer5"]);
  });

  it("player 뒤에 text 줄이 없으면 ai 한마디가 player 앞에 온다", () => {
    const r = withAi();
    r.answers.answer11 = [];
    const four = ids(buildRadioScript(r, null, null, "seed").filter((x) => x.corner === 4));
    expect(four).toEqual(["4-1", "4-2", "4-3", "ai-4-0", "4-player"]);
  });

  it("흐름 줄은 8코너 끝에 순서대로", () => {
    const s = buildRadioScript(withAi(), past(), older(), "seed");
    const eight = ids(s.filter((x) => x.corner === 8));
    expect(eight.slice(-5)).toEqual(["ai-8-0", "ai-flow-0", "ai-flow-1", "ai-flow-2", "ai-flow-3"]);
    expect(eight[eight.length - 6]).toBe("8-3-both");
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
    expect(ids(s).some((id) => id.startsWith("ai-8-"))).toBe(false);
    expect(ids(s).some((id) => id.startsWith("ai-flow-"))).toBe(false);
    expect(cornersOf(toBeats(s))).toEqual([1, 2, 3, 4, 5, 6, 7, 10, 9]);
  });

  it("편지가 비면 10번 코너도 없고, 없는 코너 키는 무시한다", () => {
    const s = buildRadioScript(
      sampleRecord({ radioAi: { corners: { "2": ["둘"], "12": ["열둘"] }, letter: [], flow: [] } }),
      null,
      null,
      "seed"
    );
    expect(s.filter((x) => x.id.startsWith("ai-")).map((x) => x.id)).toEqual(["ai-2-0"]);
    expect(s.some((x) => x.corner === 10)).toBe(false);
  });
});

describe("영상 답", () => {
  const ID = "W6KtUOmPfN8";
  const TITLE = "보지도 듣지도 말하지도 못하는 4년 차 직장인 창환 씨의 하루";
  const withVideo = (answer12: string, over: Partial<ReflectionRecord> = {}) => {
    const r = sampleRecord(over);
    r.answers.answer12 = answer12;
    return r;
  };
  const line = (s: Segment[], id: string) => s.find((x) => x.id === id) as Extract<Segment, { kind: "line" }>;

  it("찾아 둔 제목을 읽고, 주소는 읽지 않으며, 카드를 붙인다", () => {
    for (const seed of ["a", "b", "seed"]) {
      const r = withVideo(`https://youtu.be/${ID}?si=abc`, {
        videos: { answer12: { id: ID, title: TITLE, channel: "HiMUSTARD" } },
      });
      const s = buildRadioScript(r, null, null, seed);
      const l = line(s, "5-2");
      expect(l.text).toContain(`"${TITLE}"`);
      expect(texts(s)).not.toMatch(/https?:|youtu/);
      expect(l.video).toEqual({ id: ID, title: TITLE, channel: "HiMUSTARD" });
      // 영상이 아닌 답의 줄에는 카드가 없다
      expect(line(s, "5-3").video).toBeUndefined();
    }
  });

  it("정보가 없으면 링크 뺀 답, 그것도 없으면 '이 영상'", () => {
    let s = buildRadioScript(withVideo(`고양이 영상 https://www.youtube.com/watch?v=${ID}&t=3 진짜 웃김`), null, null, "a");
    expect(line(s, "5-2").text).toContain('"고양이 영상 진짜 웃김"');
    expect(line(s, "5-2").video).toEqual({ id: ID });
    s = buildRadioScript(withVideo(`https://youtu.be/${ID}`), null, null, "a");
    expect(line(s, "5-2").text).toContain('"이 영상"');
  });

  it("다른 영상의 정보는 쓰지 않는다", () => {
    const r = withVideo(`https://youtu.be/${ID}`, { videos: { answer12: { id: "AAAAAAAAAAA", title: "다른 영상", channel: "" } } });
    const s = buildRadioScript(r, null, null, "a");
    expect(texts(s)).not.toContain("다른 영상");
    expect(line(s, "5-2").video).toEqual({ id: ID });
  });

  it("유튜브가 아닌 주소도 읽지 않고, 카드도 없다", () => {
    const s = buildRadioScript(withVideo("이거 https://vimeo.com/123 최고"), null, null, "a");
    expect(line(s, "5-2").text).toContain('"이거 최고"');
    expect(line(s, "5-2").video).toBeUndefined();
  });

  it("둘 다 영상이면 아이디로 견준다", () => {
    const r = withVideo(`https://youtu.be/${ID}`);
    r.answers.answer13 = `https://www.youtube.com/watch?v=${ID}`;
    let s = buildRadioScript(r, null, null, "a");
    expect(ids(s)).toContain("5-23");
    expect(line(s, "5-23").video).toEqual({ id: ID });
    // 제목을 몰라 둘 다 "이 영상"이어도 다른 영상이면 따로 읽는다
    r.answers.answer13 = "https://youtu.be/BBBBBBBBBBB";
    s = buildRadioScript(r, null, null, "a");
    expect(ids(s)).not.toContain("5-23");
    expect(line(s, "5-3").video).toEqual({ id: "BBBBBBBBBBB" });
  });
});
