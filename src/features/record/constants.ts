export const REFLECTION_YEAR = 2026;
export const QUESTION_SET_VERSION = "adieu-2025-v1";
export const ANSWER_COUNT = 24;
export const ARRAY_ANSWER_KEYS: string[] = ["answer3", "answer9", "answer11"];

export function answerKeys(): string[] {
  return Array.from({ length: ANSWER_COUNT }, (_, i) => `answer${i + 1}`);
}
