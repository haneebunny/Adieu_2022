/** 봉인 때 AI가 써 둔 라디오 문장. 서버가 저장할 때와 화면이 읽을 때 같은 검사를 거친다. */
export type RadioAi = {
  /** 코너 번호("1"~"9") → DJ 한마디 */
  corners: Record<string, string>;
  /** 「DJ의 편지」 줄 */
  letter: string[];
  /** 「3년의 흐름」 줄. 지난 기록이 없으면 빈 배열 */
  flow: string[];
};

export const RADIO_AI_MAX_CHARS = 160;
export const RADIO_AI_MAX_LETTER = 6;
export const RADIO_AI_MAX_FLOW = 4;
const CORNER_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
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

/** 모양이 틀린 값은 버리고 쓸 수 있는 것만 남긴다. 아무것도 남지 않으면 null. */
export function sanitizeRadioAi(value: unknown): RadioAi | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const v = value as { corners?: unknown; letter?: unknown; flow?: unknown };
  const corners: Record<string, string> = {};
  if (v.corners && typeof v.corners === "object" && !Array.isArray(v.corners)) {
    const raw = v.corners as Record<string, unknown>;
    CORNER_KEYS.forEach((k) => {
      const text = clipLine(raw[k]);
      if (text) corners[k] = text;
    });
  }
  const letter = lines(v.letter, RADIO_AI_MAX_LETTER);
  const flow = lines(v.flow, RADIO_AI_MAX_FLOW);
  if (Object.keys(corners).length === 0 && letter.length === 0 && flow.length === 0) return null;
  return { corners, letter, flow };
}
