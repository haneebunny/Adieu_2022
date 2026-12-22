/** 결과 아이디: 형용사 + 명사 + 4자리 숫자(예: sunnyotter1234). AI로 만들지 않는다. */

const ADJECTIVES = ["sunny", "quiet", "brave", "cozy", "lucky", "mellow", "bright", "gentle", "happy", "calm", "witty", "swift"];
const NOUNS = ["otter", "river", "maple", "cocoa", "comet", "pebble", "tulip", "panda", "cloud", "noodle", "acorn", "radio"];

const pick = <T,>(list: T[], rand: () => number) => list[Math.floor(rand() * list.length) % list.length];

export function fallbackPublicId(rand: () => number = Math.random): string {
  const digits = String(Math.floor(rand() * 10000)).padStart(4, "0");
  return `${pick(ADJECTIVES, rand)}${pick(NOUNS, rand)}${digits}`;
}

/** 이미 쓰인 아이디면 다시 뽑는다(최대 5번). */
export async function createPublicId(deps: { isTaken(id: string): Promise<boolean>; rand?: () => number }): Promise<string> {
  const rand = deps.rand || Math.random;
  for (let i = 0; i < 5; i++) {
    const id = fallbackPublicId(i === 0 ? rand : Math.random);
    if (!(await deps.isTaken(id))) return id;
  }
  throw new Error("could not allocate publicId");
}
