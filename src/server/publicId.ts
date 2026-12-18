export type IdPrompt = { system: string; user: string };
export type Complete = (p: IdPrompt) => Promise<string>;
export type IdInput = { name: string; soulFood: string; otherAnswers: string[] };

const ADJECTIVES = ["sunny", "quiet", "brave", "cozy", "lucky", "mellow", "bright", "gentle", "happy", "calm", "witty", "swift"];
const NOUNS = ["otter", "river", "maple", "cocoa", "comet", "pebble", "tulip", "panda", "cloud", "noodle", "acorn", "radio"];

const pick = <T,>(list: T[], rand: () => number) => list[Math.floor(rand() * list.length) % list.length];
const suffix = (rand: () => number) =>
  Array.from({ length: 4 }, () => "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(rand() * 36) % 36]).join("");

export function buildIdPrompt(input: IdInput): IdPrompt {
  const info = [`- 이름: ${input.name}`, `- 소울푸드: ${input.soulFood}`, `- 기타 답변: ${input.otherAnswers.join(" / ")}`].join("\n");
  return {
    system: "너의 역할은 사용자에게 어울리는 영어 기반 아이디를 만드는 것이다. 반드시 아이디만 출력하라.",
    user: `${info}

위 사람에게 어울리는 아이디 한 개를 만들어줘.

조건:
- 영어 소문자 + 숫자만
- 8~16자
- 음식/취향/이름 등을 자연스럽게 조합
- 예: tofukimchi1004, lattecat777
- 설명 없이 아이디만 출력`,
  };
}

export function sanitizeAiId(raw: string, rand: () => number = Math.random): string | null {
  const base = (raw || "").trim().split(/\s+/)[0].toLowerCase().replace(/[^a-z0-9]/g, "");
  if (base.length < 4) return null;
  return base.slice(0, 12) + suffix(rand);
}

export function fallbackPublicId(rand: () => number = Math.random): string {
  const digits = String(Math.floor(rand() * 10000)).padStart(4, "0");
  return `${pick(ADJECTIVES, rand)}${pick(NOUNS, rand)}${digits}`;
}

export async function createPublicId(
  input: IdInput,
  deps: { complete?: Complete; isTaken(id: string): Promise<boolean>; rand?: () => number }
): Promise<string> {
  const rand = deps.rand || Math.random;
  let candidate: string | null = null;
  if (deps.complete) {
    try {
      candidate = sanitizeAiId(await deps.complete(buildIdPrompt(input)), rand);
    } catch {
      candidate = null;
    }
  }
  for (let i = 0; i < 5; i++) {
    const id = candidate || fallbackPublicId(i === 0 ? rand : Math.random);
    if (!(await deps.isTaken(id))) return id;
    candidate = null;
  }
  throw new Error("could not allocate publicId");
}
