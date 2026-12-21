import type { RadioAi } from "./radioAi";

export type Answers = Record<string, string | string[]>;

export type Photos = { main: string; more: string[] };

export type ReflectionRecord = {
  publicId: string;
  name: string;
  answers: Answers;
  reflectionYear: number | null;
  photos: Photos | null;
  songVideoId: string | null;
  previousPublicId: string | null;
  /** 2024 기록(2년 전). 제출 때 서버가 이름과 year 2024를 확인했다 */
  olderPublicId: string | null;
  /** 봉인 때 AI가 쓴 코너 한마디·편지·흐름. 없거나 모양이 틀리면 null */
  radioAi: RadioAi | null;
};
