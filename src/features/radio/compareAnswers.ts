export function normalizeForCompare(s: string): string {
  return (s || "").normalize("NFC").toLowerCase().replace(/[\s\p{P}\p{S}]/gu, "");
}

/** 정규화 후 같거나, 2글자 이상인 짧은 쪽이 긴 쪽에 포함되면 같다. */
export function isSameAnswer(a: string, b: string): boolean {
  const x = normalizeForCompare(a);
  const y = normalizeForCompare(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const [short, long] = x.length <= y.length ? [x, y] : [y, x];
  return short.length >= 2 && long.includes(short);
}

/** current 중 previous의 어떤 항목과 같은 것들. */
export function overlap(previous: string[], current: string[]): string[] {
  return current.filter((item) => previous.some((p) => isSameAnswer(p, item)));
}
