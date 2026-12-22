/** 봉인 때 AI가 써 둔 라디오 문장. 서버가 저장할 때와 화면이 읽을 때 같은 검사를 거친다. */
export type RadioAi = {
  /**
   * 코너 번호("1"~"9") → DJ 한마디(최대 2줄). sanitizeRadioAi를 거치면 늘 배열이다.
   * 예전 기록(문자열 하나)도 읽을 수 있게 대본은 둘 다 받는다.
   */
  corners: Record<string, string | string[]>;
  /** 답 키("answer1"~"answer23") → 대본이 그 답을 읽은 바로 뒤에 끼어드는 짧은 말. 예전 기록에는 없다 */
  notes?: Record<string, string>;
  /** 「DJ의 편지」 줄 */
  letter: string[];
  /** 「3년의 흐름」 줄. 지난 기록이 없으면 빈 배열 */
  flow: string[];
};

export const RADIO_AI_MAX_CHARS = 180;
export const RADIO_AI_MAX_CORNER_LINES = 2;
export const RADIO_AI_MAX_NOTES = 8;
export const RADIO_AI_MAX_LETTER = 8;
export const RADIO_AI_MAX_FLOW = 5;
const CORNER_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
/** answer24(올해 깨달은 것)는 대본이 통째로 읽으므로 끼어드는 말을 받지 않는다 */
export const NOTE_KEY = /^answer([1-9]|1[0-9]|2[0-3])$/;
const SENTENCE_END = /[.!?…。」』)~]/;

/**
 * 공백을 한 칸으로 줄이고 둥근 큰따옴표(“ ”)를 곧은 따옴표로 바꾼다(라디오가 "…"만 인용으로 칠한다).
 * max자(코드 포인트)를 넘으면 문장 끝에서, 없으면 글자 경계에서 자른다.
 */
export function clipLine(v: unknown, max: number = RADIO_AI_MAX_CHARS): string {
  if (typeof v !== "string") return "";
  const text = v.replace(/[\u201C\u201D\u201E\u201F\u2033]/g, '"').replace(/\s+/g, " ").trim();
  const chars = Array.from(text);
  if (chars.length <= max) return text;
  const head = chars.slice(0, max);
  for (let i = head.length - 1; i >= Math.floor(max / 3); i--) {
    if (SENTENCE_END.test(head[i])) return head.slice(0, i + 1).join("").trim();
  }
  return head.slice(0, max - 1).join("").trim() + "…";
}

function lines(v: unknown, limit: number): string[] {
  if (!Array.isArray(v)) return [];
  return v.map((x) => clipLine(x)).filter((x) => x !== "").slice(0, limit);
}

const isPlainObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** 한 코너 줄 목록. 예전 모양(문자열 하나)도 받는다. */
export function cornerLines(v: unknown): string[] {
  if (typeof v === "string") return lines([v], RADIO_AI_MAX_CORNER_LINES);
  return lines(v, RADIO_AI_MAX_CORNER_LINES);
}

/**
 * 모양이 틀린 값은 버리고 쓸 수 있는 것만 남긴다. 아무것도 남지 않으면 null.
 * 예전 모양({ corners: {"1": "…"}, letter, flow })과 새 모양(corners 배열, notes) 둘 다 받아 새 모양으로 돌려준다.
 */
export function sanitizeRadioAi(value: unknown): RadioAi | null {
  if (!isPlainObject(value)) return null;
  const v = value as { corners?: unknown; notes?: unknown; letter?: unknown; flow?: unknown };
  const corners: Record<string, string[]> = {};
  if (isPlainObject(v.corners)) {
    const raw = v.corners;
    CORNER_KEYS.forEach((k) => {
      const list = cornerLines(raw[k]);
      if (list.length) corners[k] = list;
    });
  }
  const notes: Record<string, string> = {};
  if (isPlainObject(v.notes)) {
    const raw = v.notes;
    Object.keys(raw)
      .filter((k) => NOTE_KEY.test(k))
      .forEach((k) => {
        if (Object.keys(notes).length >= RADIO_AI_MAX_NOTES) return;
        const text = clipLine(raw[k]);
        if (text) notes[k] = text;
      });
  }
  const letter = lines(v.letter, RADIO_AI_MAX_LETTER);
  const flow = lines(v.flow, RADIO_AI_MAX_FLOW);
  if (!Object.keys(corners).length && !Object.keys(notes).length && !letter.length && !flow.length) return null;
  return { corners, notes, letter, flow };
}
