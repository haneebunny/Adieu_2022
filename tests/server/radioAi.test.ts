import { describe, expect, it } from "vitest";
import { QUESTIONS } from "../../src/features/journal/questions";
import { clipLine, sanitizeRadioAi } from "../../src/features/record/radioAi";
import { normalizeAnswers } from "../../src/features/record/normalize";
import { SAMPLE_ANSWERS_RAW, SAMPLE_OLDER_RAW, SAMPLE_PAST_RAW } from "../../src/features/radio/sampleRecord";
import { buildRadioAiPrompt, countFragments, dropFragments, generateRadioAi, isFragment, parseRadioAi, RadioAiInput } from "../../src/server/radioAi";
import { validateSubmission } from "../../src/server/submission";

const url = (n: string) => `https://res.cloudinary.com/dhui5qhc7/image/upload/v1/adieu/2026/d/${n}.jpg`;

const input = (over: Partial<RadioAiInput> = {}): RadioAiInput => ({
  name: "지우",
  answers: normalizeAnswers(SAMPLE_ANSWERS_RAW),
  past: null,
  older: null,
  ...over,
});

/** 예전 모양(코너마다 문자열 하나). 읽으면 새 모양(validNew)이 된다 */
const valid = {
  corners: { "1": '"버텼다", 박수부터 드릴게요.', "4": "노래 좋네요." },
  letter: ["지우 님, 고마웠어요.", "내년에 또 만나요."],
  flow: ["해마다 단단해지셨어요."],
};
const validNew = {
  corners: { "1": ['"버텼다", 박수부터 드릴게요.'], "4": ["노래 좋네요."] },
  notes: {},
  letter: valid.letter,
  flow: valid.flow,
};
const rich = {
  corners: { "1": ["첫 줄.", "둘째 줄."], "5": ["영상 얘기."] },
  notes: { answer2: "행운 얘기.", answer19: "떡볶이 얘기." },
  letter: valid.letter,
  flow: valid.flow,
};
const ID = "W6KtUOmPfN8";
const VIDEO = { id: ID, title: "직장인 창환 씨의 하루", channel: "HiMUSTARD", description: "4년 차 직장인의 하루 https://x.y/z" };

describe("buildRadioAiPrompt", () => {
  it("비밀 단어, 사진 주소, 아이디는 넣지 않는다", () => {
    const r = validateSubmission({
      name: "지우",
      draftId: "draft-1234-abcd",
      answers: { ...SAMPLE_ANSWERS_RAW, answer12: "고양이 영상 https://youtu.be/abc123 진짜 웃김" },
      photos: { main: url("m"), more: ["1", "2", "3", "4", "5"].map(url) },
      previousPublicId: "old1234",
      secret: "고등어구이",
    });
    if (r.ok === false) throw new Error(r.message);
    // 제출 객체를 통째로 넘겨도 이름·답·지난 답만 읽는다
    const p = buildRadioAiPrompt({ ...(r.value as any), publicId: "pid12345", past: null, older: null });
    const all = p.system + p.user;
    expect(all).not.toContain("고등어구이");
    expect(all).not.toContain("http");
    expect(all).not.toContain("cloudinary");
    expect(all).not.toContain("draft-1234");
    expect(all).not.toContain("pid12345");
    expect(all).not.toContain("old1234");
    expect(p.user).toContain('"고양이 영상 (링크) 진짜 웃김"');
  });

  it("영상 답은 주소 대신 제목·채널·설명을 넣는다", () => {
    const answers = normalizeAnswers({ ...SAMPLE_ANSWERS_RAW, answer12: `https://youtu.be/${ID}?si=abc` });
    const p = buildRadioAiPrompt(input({ answers, videos: { answer12: { ...VIDEO, description: "4년 차 직장인의 하루" } } }));
    expect(p.user).toContain('- answer12 · 올해 가장 좋았던 영상: 유튜브 영상 "직장인 창환 씨의 하루" (채널: HiMUSTARD)');
    expect(p.user).toContain("4년 차 직장인의 하루");
    expect(p.user).not.toMatch(/http|youtu|W6KtUOmPfN8/);
    expect(p.system).toContain("제목과 설명에 적힌 내용으로만");
  });

  it("영상 정보를 못 찾았으면 제목을 모른다고 적는다(주소는 빼고)", () => {
    const answers = normalizeAnswers({ ...SAMPLE_ANSWERS_RAW, answer12: `https://youtu.be/${ID}` });
    const p = buildRadioAiPrompt(input({ answers }));
    expect(p.user).toContain("- answer12 · 올해 가장 좋았던 영상: (유튜브 링크만 있고 제목은 몰라요)");
    expect(p.user).not.toMatch(/http|youtu\.be|W6KtUOmPfN8/);
  });

  it("'없다'는 답은 인용하지 않게 표시하고, notes 키에서 뺀다", () => {
    const answers = normalizeAnswers({ ...SAMPLE_ANSWERS_RAW, answer7: "없는 것 같아...", answer9: ["엄마", "없음"] });
    const p = buildRadioAiPrompt(input({ answers }));
    expect(p.user).toContain("- answer7 · 생각지도 못한 관심을 준 사람: (없다고 답했어요)");
    expect(p.user).not.toContain("없는 것 같아");
    expect(p.user).toContain('- answer9 · 고마운 사람들: "엄마"');
    expect(p.user).not.toContain('"없음"');
    expect(p.user).not.toMatch(/notes에 쓸 수 있는 키:.*answer7,/);
    expect(p.system).toContain("(없다고 답했어요)");
  });

  it("answer24는 편지에서 답하게 하고 notes 키로는 주지 않는다", () => {
    const p = buildRadioAiPrompt(input());
    expect(p.user).toContain("- answer24 · 올해 깨달은 것 / 작년과 달라진 점:");
    expect(p.user).not.toMatch(/notes에 쓸 수 있는 키:.*answer24/);
    expect(p.user).toContain("answer24(올해 깨달은 것)에 다정하게 답하는 줄");
    expect(p.system).toContain("가르치려 들지 않고");
    expect(parseRadioAi(JSON.stringify({ notes: { answer24: "x", answer2: "y" } }))!.notes).toEqual({ answer2: "y" });
  });

  it("끼어드는 말(notes)을 답 키로 요청하고, 답이 있는 키만 알려 준다", () => {
    const answers = normalizeAnswers({ ...SAMPLE_ANSWERS_RAW, answer20: "" });
    const p = buildRadioAiPrompt(input({ answers }));
    expect(p.system).toContain('"notes"');
    expect(p.system).toContain("5~8개");
    expect(p.user).toContain("notes에 쓸 수 있는 키: answer1, answer2,");
    expect(p.user).not.toMatch(/notes에 쓸 수 있는 키:.*answer20/);
    expect(p.user).toContain("letter는 6~8줄");
  });

  it("답을 짧은 뜻과 함께 큰따옴표로 넣고, 코너 제목을 붙인다", () => {
    const p = buildRadioAiPrompt(input());
    expect(p.user).toContain('- answer1 · 2026년을 한 마디로: "버텼다"');
    expect(p.user).toContain('- answer3 · 올해 최고의 순간 TOP 3: "제주 여행", "이사", "첫 월급"');
    expect(p.user).toContain("「신청곡」");
    expect(p.user).toContain("「2027 예보」");
    expect(p.system).toContain("JSON");
    expect(p.system).toContain("150자");
    // 지켜 온 규칙
    expect(p.system).toContain("지어내지 않습니다");
    expect(p.system).toContain("자르거나 바꾸지 않습니다");
    expect(p.system).toContain("줄 알았어");
    expect(p.system).toContain("이모지");
  });

  it("2026 질문마다 뜻이 있다", () => {
    const p = buildRadioAiPrompt(input());
    // 모든 답이 채워진 견본이므로 24개 질문의 답이 모두 들어간다
    expect(QUESTIONS.length).toBe(24);
    const answered = p.user.split("\n").filter((l) => l.startsWith("- "));
    expect(answered.length).toBe(24);
  });

  it("지난 기록이 없으면 8코너와 flow를 쓰지 말라고 한다", () => {
    const p = buildRadioAiPrompt(input());
    expect(p.user).toContain("「1년 전 오늘」 지난 기록이 없어 이 코너는 방송하지 않아요. 쓰지 마세요.");
    expect(p.user).toContain('corners에 쓸 키: "1", "2", "3", "4", "5", "6", "7", "9" (');
    expect(p.user).toContain("flow는 빈 배열");
    expect(p.user).not.toContain("[2025년");
  });

  it("지난 기록은 뜻을 아는 키만 보낸다", () => {
    const past = normalizeAnswers({ ...SAMPLE_PAST_RAW, answer5: "옛날 사람" });
    const p = buildRadioAiPrompt(input({ past, older: normalizeAnswers(SAMPLE_OLDER_RAW) }));
    expect(p.user).toContain("[2025년 기록(1년 전)]");
    expect(p.user).toContain('- 그해를 한 마디로: "달렸다"');
    expect(p.user).toContain("[2024년 기록(2년 전)]");
    expect(p.user).toContain('- 그해를 한 마디로: "걸었다"');
    expect(p.user).not.toContain("옛날 사람");
    expect(p.user).toContain("flow는 위 지난 기록과");
    expect(p.user).toContain('corners에 쓸 키: "1", "2", "3", "4", "5", "6", "7", "8", "9" (');
  });

  it("빈 코너는 쓰지 말라고 적는다", () => {
    const answers = normalizeAnswers({ ...SAMPLE_ANSWERS_RAW, answer20: "" });
    const user = buildRadioAiPrompt(input({ answers })).user;
    expect(user).toContain("「도착한 문자」 답이 없어요. 쓰지 마세요.");
    expect(user).toContain('corners에 쓸 키: "1", "2", "3", "4", "5", "6", "9" (');
  });
});

describe("parseRadioAi", () => {
  it("정상 JSON을 받는다(예전 모양은 새 모양으로)", () => {
    expect(parseRadioAi(JSON.stringify(valid))).toEqual(validNew);
    expect(parseRadioAi(JSON.stringify(rich))).toEqual(rich);
  });

  it("코드 블록으로 감싸도 읽는다", () => {
    expect(parseRadioAi("```json\n" + JSON.stringify(rich) + "\n```")).toEqual(rich);
  });

  it("코너는 2줄까지, 끼어드는 말은 answer1~23 키만 8개까지", () => {
    const notes: Record<string, unknown> = {
      answer0: "영",
      answer24: "스물넷",
      answer1x: "엑스",
      corner1: "코너",
      answer5: 5,
      answer6: "  ",
    };
    for (let i = 1; i <= 12; i++) notes[`answer${i + 6}`] = `말 ${i}`;
    const r = parseRadioAi(JSON.stringify({ corners: { "1": ["가", "나", "다"], "2": [1, "둘"], "3": [] }, notes }));
    expect(r && r.corners).toEqual({ "1": ["가", "나"], "2": ["둘"] });
    expect(r && Object.keys(r.notes)).toEqual(["answer7", "answer8", "answer9", "answer10", "answer11", "answer12", "answer13", "answer14"]);
  });

  it("끼어드는 말만 있어도 쓴다", () => {
    expect(parseRadioAi(JSON.stringify({ notes: { answer2: "행운" } }))).toEqual({
      corners: {},
      notes: { answer2: "행운" },
      letter: [],
      flow: [],
    });
  });

  it("JSON이 아니거나 쓸 게 없으면 null", () => {
    expect(parseRadioAi("")).toBeNull();
    expect(parseRadioAi("안녕하세요 DJ입니다")).toBeNull();
    expect(parseRadioAi('{"corners":')).toBeNull();
    expect(parseRadioAi("[1,2,3]")).toBeNull();
    expect(parseRadioAi("null")).toBeNull();
    expect(parseRadioAi('{"corners":{},"letter":[],"flow":[]}')).toBeNull();
    expect(parseRadioAi('{"corners":{"1":"  ","2":3},"letter":[null, ""],"flow":"x"}')).toBeNull();
  });

  it("코너 키는 1~9만, 값은 문자열(또는 문자열 배열)만 남긴다", () => {
    const r = parseRadioAi(
      JSON.stringify({
        corners: { "0": "영", "1": " 하나 ", "9": "아홉", "10": "열", x: "엑스", "2": 2, "3": ["배열"], "4": null },
        letter: ["줄", 5, { a: 1 }, "  ", "둘째 줄"],
        flow: [true, "흐름"],
        extra: "버린다",
      })
    );
    expect(r).toEqual({ corners: { "1": ["하나"], "3": ["배열"], "9": ["아홉"] }, notes: {}, letter: ["줄", "둘째 줄"], flow: ["흐름"] });
  });

  it("형식이 틀린 칸은 비우고 나머지는 남긴다", () => {
    expect(parseRadioAi(JSON.stringify({ corners: "x", letter: ["편지"], flow: { a: 1 } }))).toEqual({
      corners: {},
      notes: {},
      letter: ["편지"],
      flow: [],
    });
  });

  it("편지는 8줄, 흐름은 5줄까지", () => {
    const many = Array.from({ length: 11 }, (_, i) => `줄 ${i}`);
    const r = parseRadioAi(JSON.stringify({ corners: {}, letter: many, flow: many }));
    expect(r && r.letter).toEqual(many.slice(0, 8));
    expect(r && r.flow).toEqual(many.slice(0, 5));
  });

  it("너무 긴 줄은 180자 안에서 문장 끝이나 글자 경계로 자른다", () => {
    const sentence = "가".repeat(119) + ". ";
    const r = parseRadioAi(
      JSON.stringify({ corners: { "1": sentence + "나".repeat(200) }, notes: { answer3: "라".repeat(300) }, letter: ["다".repeat(300)], flow: [] })
    );
    expect(r && r.corners["1"]).toEqual(["가".repeat(119) + "."]);
    expect(Array.from(r ? r.notes.answer3 : "").length).toBe(180);
    const letter = r ? r.letter[0] : "";
    expect(Array.from(letter).length).toBe(180);
    expect(letter.endsWith("…")).toBe(true);
  });

  it("글자를 반으로 쪼개지 않는다(이모지 같은 두 칸 문자)", () => {
    const out = clipLine("😀".repeat(200));
    expect(Array.from(out).length).toBe(180);
    expect(out).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/);
  });

  it("둥근 큰따옴표는 곧은 따옴표로 바꾼다", () => {
    expect(clipLine("\u201C버텼다\u201D는 말")).toBe('"버텼다"는 말');
  });

  it("공백과 줄바꿈은 한 칸으로", () => {
    expect(clipLine("  안녕\n\n하세요  ")).toBe("안녕 하세요");
  });
});

describe("sanitizeRadioAi", () => {
  it("문서에서 읽은 값도 같은 검사를 거친다", () => {
    expect(sanitizeRadioAi(null)).toBeNull();
    expect(sanitizeRadioAi("문자열")).toBeNull();
    expect(sanitizeRadioAi(valid)).toEqual(validNew);
    expect(sanitizeRadioAi(rich)).toEqual(rich);
  });
});

describe("generateRadioAi", () => {
  it("가짜 complete의 결과를 검사해 돌려준다", async () => {
    let seen = "";
    const r = await generateRadioAi(input({ past: normalizeAnswers(SAMPLE_PAST_RAW) }), async (p) => {
      seen = p.user;
      return JSON.stringify(rich);
    });
    expect(seen).toContain("지우");
    expect(r).toEqual(rich);
  });

  it("영상 정보를 프롬프트에 넘긴다", async () => {
    let seen = "";
    const answers = normalizeAnswers({ ...SAMPLE_ANSWERS_RAW, answer12: `https://youtu.be/${ID}` });
    await generateRadioAi(input({ answers, videos: { answer12: VIDEO } }), async (p) => {
      seen = p.user;
      return JSON.stringify(rich);
    });
    expect(seen).toContain('"직장인 창환 씨의 하루"');
    expect(seen).not.toContain("http");
  });

  it("지난 기록이 없어도 끼어드는 말만 있으면 쓴다", async () => {
    const r = await generateRadioAi(input(), async () => JSON.stringify({ notes: { answer2: "행운이네요." }, flow: ["흐름입니다."] }));
    expect(r).toEqual({ corners: {}, notes: { answer2: "행운이네요." }, letter: [], flow: [] });
  });

  it("지난 기록이 없으면 flow는 비운다", async () => {
    const r = await generateRadioAi(input(), async () => JSON.stringify(valid));
    expect(r && r.flow).toEqual([]);
    expect(r && r.letter).toEqual(valid.letter);
  });

  it("지난 기록이 없고 flow만 왔으면 null", async () => {
    const r = await generateRadioAi(input(), async () => JSON.stringify({ corners: {}, letter: [], flow: ["흐름"] }));
    expect(r).toBeNull();
  });

  it("2024 기록만 있어도 flow를 남긴다", async () => {
    const r = await generateRadioAi(input({ older: normalizeAnswers(SAMPLE_OLDER_RAW) }), async () => JSON.stringify(valid));
    expect(r && r.flow).toEqual(valid.flow);
  });

  it("시간이 넘으면 null이고 요청을 끊는다", async () => {
    let aborted = false;
    const started = Date.now();
    const r = await generateRadioAi(
      input(),
      (p) =>
        new Promise<string>((resolve) => {
          if (p.signal) p.signal.addEventListener("abort", () => (aborted = true));
          setTimeout(() => resolve(JSON.stringify(valid)), 500);
        }),
      30
    );
    expect(r).toBeNull();
    expect(aborted).toBe(true);
    expect(Date.now() - started).toBeLessThan(400);
  });

  it("complete가 throw해도(동기·비동기) null", async () => {
    expect(await generateRadioAi(input(), async () => Promise.reject(new Error("429")))).toBeNull();
    expect(
      await generateRadioAi(input(), () => {
        throw new Error("sync");
      })
    ).toBeNull();
  });

  it("엉뚱한 출력이면 null", async () => {
    expect(await generateRadioAi(input(), async () => "죄송해요, JSON을 못 만들었어요")).toBeNull();
  });
});

describe("radioAiRequest", () => {
  it("2600 토큰, 추론 없음, JSON, 25초 제한", async () => {
    const { radioAiRequest } = await import("../../src/server/openai");
    const { RADIO_AI_TIMEOUT_MS } = await import("../../src/server/radioAi");
    const req = radioAiRequest({ system: "s", user: "u" });
    expect(req.max_completion_tokens).toBe(2600);
    expect(req.reasoning_effort).toBe("none");
    expect(req.response_format).toEqual({ type: "json_object" });
    expect(RADIO_AI_TIMEOUT_MS).toBe(25000);
  });
});

describe("끊긴 문장 거르기", () => {
  it("문장부호 없이 끝나거나 너무 짧으면 끊긴 줄", () => {
    expect(isFragment("가장 자주 연락한 사람이")).toBe(true);
    expect(isFragment("아일릿의")).toBe(true);
    expect(isFragment("이루리")).toBe(true);
    expect(isFragment("제목부터 인사성이 밝습니다.")).toBe(false);
    expect(isFragment('많이 들은 노래가 "이제 안녕!"')).toBe(false);
  });

  it("끊긴 줄은 버리고, 빈 코너는 지운다", () => {
    const ai = sanitizeRadioAi({ corners: { "4": ["가장 자주 연락한 사람이"], "5": ["좋은 줄입니다.", "아일릿의"] }, notes: { answer2: "이건" }, letter: ["편지 첫 줄입니다.", "이루리"], flow: [] })!;
    expect(countFragments(ai)).toBe(4);
    const d = dropFragments(ai);
    expect(Object.keys(d.corners)).toEqual(["5"]);
    expect(d.letter).toEqual(["편지 첫 줄입니다."]);
    expect(Object.keys(d.notes || {})).toEqual([]);
  });

  it("첫 결과에 끊긴 줄이 있으면 한 번 더 받아 덜 끊긴 쪽을 쓴다", async () => {
    const bad = JSON.stringify({ corners: { "1": ["아일릿의"] }, notes: {}, letter: ["편지입니다.", "이루리"], flow: [] });
    const good = JSON.stringify({ corners: { "1": ["첫 코너 한마디입니다."] }, notes: {}, letter: ["편지입니다.", "둘째 줄입니다."], flow: [] });
    let calls = 0;
    const r = await generateRadioAi({ name: "지우", answers: normalizeAnswers(SAMPLE_ANSWERS_RAW), past: null, older: null }, async () => (++calls === 1 ? bad : good));
    expect(calls).toBe(2);
    expect(r!.letter).toEqual(["편지입니다.", "둘째 줄입니다."]);
  });
});
