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
};
