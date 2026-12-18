const PUBLIC_ID = /^[a-z0-9]{4,32}$/i;

/** 결과 링크(…/ending_credit/{id}) 또는 ID 문자열에서 publicId를 꺼낸다. */
export function extractPublicId(input: string): string | null {
  const s = (input || "").trim();
  if (!s) return null;
  const match = s.match(/ending_credit\/([^/?#\s]+)/);
  let candidate = match ? match[1] : s;
  try {
    candidate = decodeURIComponent(candidate);
  } catch {
    return null;
  }
  return PUBLIC_ID.test(candidate) ? candidate : null;
}
