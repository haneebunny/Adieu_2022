import { NB } from "./motion";

export function toGlyphChars(text: string): string[] {
  return Array.from(text).map((ch) => (ch === " " ? NB : ch));
}

/** 공백은 앞 단어 끝에 붙여 단어 단위로 나눈다(줄바꿈이 단어 단위가 되도록). */
export function splitWords(text: string): string[][] {
  const words: string[][] = [];
  let cur: string[] = [];
  toGlyphChars(text).forEach((ch) => {
    cur.push(ch);
    if (ch === NB) {
      words.push(cur);
      cur = [];
    }
  });
  if (cur.length) words.push(cur);
  return words;
}

export type InputDiff = { keep: number; added: string[]; imeSwap: boolean };

export function diffInput(prev: string, next: string): InputDiff {
  const o = toGlyphChars(prev);
  const n = toGlyphChars(next);
  let k = 0;
  while (k < o.length && k < n.length && o[k] === n[k]) k++;
  return { keep: k, added: n.slice(k), imeSwap: o.length === n.length && k === n.length - 1 };
}

export function joinsPrevious(prevChar: string | undefined, ch: string): boolean {
  return !!prevChar && prevChar !== NB && ch !== NB;
}
