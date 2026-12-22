import { describe, expect, it } from "vitest";
import { buildRadioScript, readAloudChunks, Segment } from "../../src/features/radio/radioScript";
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

  // AI 없는 대본(JSON)의 sha256 앞 16자리. 영상 카드·AI 끼어드는 말을 넣을 때(35115e0)는 이전과 같았고,
  // 그 뒤 목록 세로 보기·고마운 사람 차트·「올해 알게 된 것」(answer24)·견본 답으로 일부러 바꿨다. 대본이 바뀌면 이 값도 같이 고친다.
  const BEFORE: Record<string, string> = {
    "a|00": "cfa113a92e6c2134",
    "a|10": "ec2948800a88b046",
    "a|11": "dd76676be9db878b",
    "a|01": "83abc7e1031dbcea",
    "seed|00": "f323ad17d0b485c2",
    "seed|10": "fe9e8791e17267e3",
    "seed|11": "b02bea8a4a65c1de",
    "seed|01": "91042a5c74e8809e",
    "sunnyotter1234|00": "486f52b7d36d444e",
    "sunnyotter1234|10": "5aad3e304460a010",
    "sunnyotter1234|11": "e7a0e0156fe733f3",
    "sunnyotter1234|01": "ca6da85d5ab244e7",
    "x9|00": "37d7cedbe55dacc0",
    "x9|10": "6dca46ed228bd526",
    "x9|11": "14fc531d41de8d17",
    "x9|01": "82afd082a955a0e5"
  };
  it("ai가 없으면 대본이 고정해 둔 것과 바이트 단위로 같다", () => {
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
    // 「올해 알게 된 것」 묶음은 AI 한마디 뒤, 끝인사 앞
    expect(nine[nine.indexOf("9-learn-lead") - 1]).toBe("ai-9-0");
    expect(nine.slice(-3)).toEqual(["9-learn-close", "9-8", "9-share"]);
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

describe("'없다'는 답", () => {
  const line = (s: Segment[], id: string) => s.find((x) => x.id === id) as Extract<Segment, { kind: "line" }> | undefined;

  it("answer7이 '없는 것 같아...'면 3-5가 인용하지 않고 조용한 줄로 바꾼다", () => {
    for (const seed of ["a", "b", "seed", "sunnyotter1234"]) {
      const r = sampleRecord();
      r.answers.answer7 = "없는 것 같아...";
      const s = buildRadioScript(r, null, null, seed);
      expect(ids(s)).not.toContain("3-5");
      expect(ids(s)).toContain("3-5-none");
      expect(texts(s)).not.toContain("없는 것 같아");
      expect(texts(s)).not.toContain("깜짝 등장");
    }
  });

  it("빈 답이면 '없는' 줄도 없다(건너뛴 질문일 수 있다)", () => {
    const r = sampleRecord();
    r.answers.answer7 = "";
    const s = buildRadioScript(r, null, null, "a");
    expect(ids(s)).not.toContain("3-5");
    expect(ids(s)).not.toContain("3-5-none");
  });

  it("코너 답이 모두 '없다'면 코너의 빈 답 문장을 쓴다", () => {
    const r = sampleRecord();
    for (const k of ["answer4", "answer5", "answer6", "answer7", "answer8"]) r.answers[k] = "딱히";
    r.answers.answer9 = ["-", "없음"];
    const s = buildRadioScript(r, null, null, "seed").filter((x) => x.corner === 3);
    expect(ids(s)).toEqual(["3-empty"]);
  });

  it("다른 코너도 '없다'는 답은 빈 답으로 본다", () => {
    const r = sampleRecord();
    r.answers.answer2 = "글쎄..";
    r.answers.answer20 = "기억이 안 나";
    const s = buildRadioScript(r, null, null, "a");
    expect(ids(s)).toContain("2-empty-luck");
    expect(ids(s)).toContain("7-empty");
    expect(texts(s)).not.toMatch(/글쎄|기억이 안 나/);
  });

  it("목록 답은 '없다'는 항목만 빼고 남은 항목으로 순위를 다시 매긴다", () => {
    const r = sampleRecord();
    r.answers.answer9 = ["엄마", "없음", "민지", "..."];
    const s = buildRadioScript(r, null, null, "a");
    expect(ids(s).filter((id) => id.startsWith("3-7-rank-"))).toEqual(["3-7-rank-2", "3-7-rank-1"]);
    expect(line(s, "3-7-rank-1")!.rank!.name).toBe("엄마");
    expect(line(s, "3-7-rank-2")!.rank!.name).toBe("민지");
    expect(line(s, "3-7-intro")!.text).toMatch(/2위부터/);
  });
});

describe("목록 답은 세로 목록으로", () => {
  const line = (s: Segment[], id: string) => s.find((x) => x.id === id) as Extract<Segment, { kind: "line" }>;

  it("노래 3곡은 items 3개, 문장에는 쉼표로 이은 목록이 없다", () => {
    for (const seed of ["a", "b", "seed"]) {
      const s = buildRadioScript(sampleRecord(), null, null, seed);
      const l = line(s, "4-4");
      expect(l.items).toEqual(["윤슬밴드 - 여름 끝", "구름섬 - 첫눈", "밤산책 - 새벽 노래"]);
      expect(l.text).not.toContain("윤슬밴드");
      expect(l.text).not.toContain(", ");
    }
  });

  it("한 곡이면 문장 안에 그대로", () => {
    const r = sampleRecord();
    r.answers.answer11 = ["윤슬밴드 - 여름 끝"];
    const l = line(buildRadioScript(r, null, null, "a"), "4-4");
    expect(l.items).toBeUndefined();
    expect(l.text).toContain("윤슬밴드 - 여름 끝");
  });

  it("작년 노래 목록 비교도 2곡 이상이면 items", () => {
    const r = sampleRecord();
    r.answers.answer11 = ["새 노래"];
    const s = buildRadioScript(r, normalizeAnswers(SAMPLE_PAST_RAW), null, "a");
    const l = line(s, "8-top3-diff");
    expect(l.items).toEqual(["윤슬밴드 - 여름 끝", "오래된 노래"]);
    expect(l.text).not.toContain("오래된 노래");
  });

  it("어느 줄에도 쉼표로 이은 답 목록이 남지 않는다", () => {
    const s = buildRadioScript(sampleRecord(), normalizeAnswers(SAMPLE_PAST_RAW), normalizeAnswers(SAMPLE_OLDER_RAW), "a");
    expect(texts(s)).not.toContain("엄마, 민지");
    expect(texts(s)).not.toContain("여름 끝, ");
  });
});

describe("고마운 사람 차트", () => {
  const line = (s: Segment[], id: string) => s.find((x) => x.id === id) as Extract<Segment, { kind: "line" }>;
  const three = (s: Segment[]) => ids(s.filter((x) => x.corner === 3 && x.id.startsWith("3-7")));

  it("5명이면 5·4·3·2위, 뜸, 1위, 맺음 순서로 한 칸씩", () => {
    for (const seed of ["a", "b", "seed", "sunnyotter1234"]) {
      const s = buildRadioScript(sampleRecord(), null, null, seed);
      expect(three(s)).toEqual([
        "3-7-intro",
        "3-7-rank-5",
        "3-7-rank-4",
        "3-7-rank-3",
        "3-7-rank-2",
        "3-7-drumroll",
        "3-7-rank-1",
        "3-7-outro",
      ]);
      expect(line(s, "3-7-intro").text).toContain("5위부터");
      expect(line(s, "3-7-rank-1").rank).toMatchObject({ n: 1, name: "엄마" });
      expect(line(s, "3-7-rank-5").rank).toMatchObject({ n: 5, name: "팀장님" });
      expect(line(s, "3-7-drumroll").text).toContain("대망의 1위");
      // 1위가 아닌 칸 중 2~3칸에만 짧은 말
      const asides = [2, 3, 4, 5].filter((n) => line(s, `3-7-rank-${n}`).rank!.aside);
      expect(asides.length).toBeGreaterThanOrEqual(2);
      expect(asides.length).toBeLessThanOrEqual(3);
      // 순위 칸은 하나씩 Beat가 된다
      const beats = toBeats(s).filter((b) => b.segments[0].id.startsWith("3-7"));
      expect(beats.every((b) => b.segments.length === 1)).toBe(true);
    }
  });

  it("같은 시드면 같은 차트", () => {
    const a = buildRadioScript(sampleRecord(), null, null, "x");
    const b = buildRadioScript(sampleRecord(), null, null, "x");
    expect(a.filter((x) => x.corner === 3)).toEqual(b.filter((x) => x.corner === 3));
  });

  it("3명이면 3위부터", () => {
    const r = sampleRecord();
    r.answers.answer9 = ["엄마", "민지", "수현"];
    const s = buildRadioScript(r, null, null, "a");
    expect(three(s)).toEqual(["3-7-intro", "3-7-rank-3", "3-7-rank-2", "3-7-drumroll", "3-7-rank-1", "3-7-outro"]);
    expect(line(s, "3-7-intro").text).toContain("3위부터");
  });

  it("1명이면 차트 없이 한 줄", () => {
    const r = sampleRecord();
    r.answers.answer9 = ["엄마"];
    const s = buildRadioScript(r, null, null, "a");
    expect(three(s)).toEqual(["3-7"]);
    expect(line(s, "3-7").text).toContain('"엄마"');
  });

  it("끼어드는 말(answer9)은 1위 칸 뒤에", () => {
    const r = sampleRecord({ radioAi: { corners: {}, notes: { answer9: "고마운 이름들" }, letter: [], flow: [] } });
    const s = ids(buildRadioScript(r, null, null, "a"));
    expect(s[s.indexOf("ai-note-answer9") - 1]).toBe("3-7-rank-1");
    r.answers.answer9 = ["엄마"];
    const one = ids(buildRadioScript(r, null, null, "a"));
    expect(one[one.indexOf("ai-note-answer9") - 1]).toBe("3-7");
  });
});

describe("올해 알게 된 것(answer24)", () => {
  const LONG =
    "올해는 많은 걸 내려놓는 법을 배웠다. 예전엔 모든 약속을 다 지켜야 마음이 편했는데, 이제는 못 지킨 약속도 솔직하게 말하면 괜찮다는 걸 안다! " +
    "회사에서는 모르는 걸 모른다고 말하는 게 부끄럽지 않았고, 그 덕에 오히려 일이 빨라졌다.\n" +
    "가족한테는 고맙다는 말을 조금 더 자주 했다. 엄마가 처음엔 어색해하다가 나중엔 먼저 고맙다고 해 줘서 웃었다. " +
    "친구들과는 자주 못 만났지만 만날 때마다 더 오래 이야기했다. 내년에도 이 속도면 좋겠다… 너무 빠르지도, 너무 느리지도 않게. " +
    "그리고 아무것도 안 한 날을 실패라고 부르지 않기로 했다. 쉬는 것도 하루를 사는 방법이니까. 이 말을 꼭 남겨 두고 싶었다.";
  const norm = (t: string) => t.replace(/\s+/g, " ").trim();
  const learn = (s: Segment[]) => s.filter((x) => x.id.startsWith("9-learn"));

  it("긴 답은 90자 이하 조각들로 차례로, 이으면 원래 글", () => {
    const chunks = readAloudChunks(LONG);
    expect(chunks.length).toBeGreaterThan(3);
    expect(chunks.length).toBeLessThanOrEqual(8);
    chunks.forEach((c) => expect(Array.from(c).length).toBeLessThanOrEqual(90));
    expect(chunks.join(" ")).toBe(norm(LONG));

    const r = sampleRecord();
    r.answers.answer24 = LONG;
    const s = buildRadioScript(r, null, null, "a");
    const ids9 = learn(s).map((x) => x.id);
    expect(ids9).toEqual(["9-learn-lead", ...chunks.map((_, i) => `9-learn-${i}`), "9-learn-close"]);
    expect((learn(s)[0] as { text: string }).text).toBe("끝으로, 지우 님이 올해 알게 된 것입니다.");
    chunks.forEach((c, i) => {
      const seg = s.find((x) => x.id === `9-learn-${i}`) as Extract<Segment, { kind: "line" }>;
      expect(seg.text).toBe(`"${c}"`);
      expect(seg.quoted).toBe(true);
    });
    // 조각마다 한 Beat
    const beats = toBeats(s).filter((b) => b.segments[0].id.startsWith("9-learn"));
    expect(beats.length).toBe(chunks.length + 2);
  });

  it("끝인사 바로 앞, AI 9코너 한마디보다 뒤", () => {
    const r = sampleRecord({ radioAi: SAMPLE_RADIO_AI });
    r.answers.answer24 = "짧게 한 줄.";
    const nine = ids(buildRadioScript(r, null, null, "a").filter((x) => x.corner === 9));
    expect(nine.slice(-6)).toEqual(["ai-9-0", "9-learn-lead", "9-learn-0", "9-learn-close", "9-8", "9-share"]);
  });

  it("빈 답이나 '없다'는 답이면 통째로 없다", () => {
    for (const v of ["", "   ", "딱히 없음..", "모르겠어"]) {
      const r = sampleRecord();
      r.answers.answer24 = v;
      expect(learn(buildRadioScript(r, null, null, "a"))).toEqual([]);
    }
  });

  it("아주 긴 글도 버리지 않고 8조각 안에 담는다", () => {
    const huge = Array.from({ length: 40 }, (_, i) => `${i}번째 문장은 이렇게 꽤 길게 이어지는 생각입니다.`).join(" ");
    const chunks = readAloudChunks(huge);
    expect(chunks.length).toBeLessThanOrEqual(8);
    expect(chunks.join(" ")).toBe(norm(huge));
  });

  it("문장부호 없는 긴 글은 띄어쓰기에서 자른다", () => {
    const words = Array.from({ length: 30 }, () => "그냥계속쓰는말").join(" ");
    const chunks = readAloudChunks(words);
    chunks.forEach((c) => expect(Array.from(c).length).toBeLessThanOrEqual(90));
    expect(chunks.join(" ")).toBe(words);
  });
});
