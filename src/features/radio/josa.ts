export type JosaPair = "이가" | "을를" | "은는";

const HANGUL_FIRST = 0xac00;
const HANGUL_LAST = 0xd7a3;
const PAIRS: Record<JosaPair, [string, string]> = {
  이가: ["이", "가"],
  을를: ["을", "를"],
  은는: ["은", "는"],
};

/** 마지막 글자 받침으로 조사를 고른다. 한글 음절로 끝나지 않으면 null. */
export function pickJosa(word: string, pair: JosaPair): string | null {
  const trimmed = (word || "").trim().replace(/["'”’」』)\]]+$/, "");
  if (!trimmed) return null;
  const code = trimmed.charCodeAt(trimmed.length - 1);
  if (code < HANGUL_FIRST || code > HANGUL_LAST) return null;
  const hasBatchim = (code - HANGUL_FIRST) % 28 !== 0;
  const [withBatchim, withoutBatchim] = PAIRS[pair];
  return hasBatchim ? withBatchim : withoutBatchim;
}
