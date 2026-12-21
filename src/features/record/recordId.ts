/**
 * 지난 기록(2024·2025)과 연결 키(previousPublicId·olderPublicId)에 쓰는 publicId 모양.
 * 2024 기록 일부는 한글 음절 + 숫자(예: "하니1234")라서 한글을 허용한다. 2026 publicId 생성 규칙과는 별개다.
 */
export const RECORD_ID_PATTERN = /^[a-z0-9가-힣]{4,32}$/i;

export function isRecordId(v: unknown): v is string {
  return typeof v === "string" && RECORD_ID_PATTERN.test(v);
}

/** 결과 화면 주소. 한글 id도 안전하도록 인코딩한다(Next 동적 경로가 다시 풀어 준다). */
export function endingCreditHref(publicId: string): string {
  return `/river/ending_credit/${encodeURIComponent(publicId)}`;
}
