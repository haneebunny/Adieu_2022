import { describe, expect, it } from "vitest";
import { QUESTIONS } from "../../src/features/journal/questions";
import { clipLine, sanitizeRadioAi } from "../../src/features/record/radioAi";
import { normalizeAnswers } from "../../src/features/record/normalize";
import { SAMPLE_ANSWERS_RAW, SAMPLE_OLDER_RAW, SAMPLE_PAST_RAW } from "../../src/features/radio/sampleRecord";
import { buildRadioAiPrompt, generateRadioAi, parseRadioAi, RadioAiInput } from "../../src/server/radioAi";
import { validateSubmission } from "../../src/server/submission";

const url = (n: string) => `https://res.cloudinary.com/dhui5qhc7/image/upload/v1/adieu/2026/d/${n}.jpg`;

const input = (over: Partial<RadioAiInput> = {}): RadioAiInput => ({
  name: "지우",
  answers: normalizeAnswers(SAMPLE_ANSWERS_RAW),
  past: null,
  older: null,
  ...over,
});

const valid = {
  corners: { "1": '"버텼다", 박수부터 드릴게요.', "4": "노래 좋네요." },
  letter: ["지우 님, 고마웠어요.", "내년에 또 만나요."],
  flow: ["해마다 단단해지셨어요."],
};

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

  it("답을 짧은 뜻과 함께 큰따옴표로 넣고, 코너 제목을 붙인다", () => {
    const p = buildRadioAiPrompt(input());
    expect(p.user).toContain('- 2026년을 한 마디로: "버텼다"');
    expect(p.user).toContain('- 올해 최고의 순간 TOP 3: "제주 여행", "이사", "첫 월급"');
    expect(p.user).toContain("「신청곡」");
    expect(p.user).toContain("「2027 예보」");
    expect(p.system).toContain("JSON");
    expect(p.system).toContain("120자");
  });

  it("2026 질문마다 뜻이 있다", () => {
    const p = buildRadioAiPrompt(input());
    // 모든 답이 채워진 견본이므로 23개 질문의 답이 모두 들어간다
    expect(QUESTIONS.length).toBe(23);
    const answered = p.user.split("\n").filter((l) => l.startsWith("- "));
    expect(answered.length).toBe(23);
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
  it("정상 JSON을 받는다", () => {
    expect(parseRadioAi(JSON.stringify(valid))).toEqual(valid);
  });

  it("코드 블록으로 감싸도 읽는다", () => {
    expect(parseRadioAi("```json\n" + JSON.stringify(valid) + "\n```")).toEqual(valid);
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

  it("코너 키는 1~9만, 값은 문자열만 남긴다", () => {
    const r = parseRadioAi(
      JSON.stringify({
        corners: { "0": "영", "1": " 하나 ", "9": "아홉", "10": "열", x: "엑스", "2": 2, "3": ["배열"], "4": null },
        letter: ["줄", 5, { a: 1 }, "  ", "둘째 줄"],
        flow: [true, "흐름"],
        extra: "버린다",
      })
    );
    expect(r).toEqual({ corners: { "1": "하나", "9": "아홉" }, letter: ["줄", "둘째 줄"], flow: ["흐름"] });
  });

  it("형식이 틀린 칸은 비우고 나머지는 남긴다", () => {
    expect(parseRadioAi(JSON.stringify({ corners: "x", letter: ["편지"], flow: { a: 1 } }))).toEqual({
      corners: {},
      letter: ["편지"],
      flow: [],
    });
  });

  it("편지는 6줄, 흐름은 4줄까지", () => {
    const many = Array.from({ length: 9 }, (_, i) => `줄 ${i}`);
    const r = parseRadioAi(JSON.stringify({ corners: {}, letter: many, flow: many }));
    expect(r && r.letter).toEqual(many.slice(0, 6));
    expect(r && r.flow).toEqual(many.slice(0, 4));
  });

  it("너무 긴 줄은 160자 안에서 문장 끝이나 글자 경계로 자른다", () => {
    const sentence = "가".repeat(99) + ". ";
    const r = parseRadioAi(JSON.stringify({ corners: { "1": sentence + "나".repeat(200) }, letter: ["다".repeat(300)], flow: [] }));
    expect(r && r.corners["1"]).toBe("가".repeat(99) + ".");
    const letter = r ? r.letter[0] : "";
    expect(Array.from(letter).length).toBe(160);
    expect(letter.endsWith("…")).toBe(true);
  });

  it("글자를 반으로 쪼개지 않는다(이모지 같은 두 칸 문자)", () => {
    const out = clipLine("😀".repeat(200));
    expect(Array.from(out).length).toBe(160);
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
    expect(sanitizeRadioAi(valid)).toEqual(valid);
  });
});

describe("generateRadioAi", () => {
  it("가짜 complete의 결과를 검사해 돌려준다", async () => {
    let seen = "";
    const r = await generateRadioAi(input({ past: normalizeAnswers(SAMPLE_PAST_RAW) }), async (p) => {
      seen = p.user;
      return JSON.stringify(valid);
    });
    expect(seen).toContain("지우");
    expect(r).toEqual(valid);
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
