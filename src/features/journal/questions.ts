export type ChapterNo = 1 | 2 | 3 | 4 | 5;
export type QuestionKind = { type: "text" } | { type: "list"; count: number };
export type Question = { key: string; chapter: ChapterNo; prompt: string; reaction: string; kind: QuestionKind; placeholder?: string };
export type ChapterInfo = { no: number; title: string; english: string; image: string; href: string };

const T: QuestionKind = { type: "text" };
const L = (count: number): QuestionKind => ({ type: "list", count });

export const QUESTIONS: Question[] = [
  { key: "answer1", chapter: 1, prompt: "2026년을 한 마디로 말하면?", reaction: "수고했어요.", kind: T },
  { key: "answer2", chapter: 1, prompt: "이런 순간, 나는 행운이라고 느꼈어.", reaction: "그리고,", kind: T },
  { key: "answer3", chapter: 1, prompt: "올해 최고의 순간 TOP 3를 꼽자면...", reaction: "이런 순간들이 행복했어.", kind: L(3) },
  { key: "answer4", chapter: 2, prompt: "가장 자주 연락한 사람은 누구였을까? 통화 목록을 살펴보자.", reaction: "이렇게 연락을 많이 했다니!", kind: T },
  { key: "answer5", chapter: 2, prompt: "나에게 가장 큰 영향을 준 사람은?", reaction: "어떤 영향을 받았는데?", kind: T },
  { key: "answer6", chapter: 2, prompt: "올해 새로 친해진 사람은?", reaction: "올해도 누군가를 얻었지!", kind: T },
  { key: "answer7", chapter: 2, prompt: "나에게 생각지도 못한 관심을 준 사람은,", reaction: "고마운 사람이여!", kind: T },
  { key: "answer8", chapter: 2, prompt: "연락하고 싶은데 못 한 사람, 아쉬움이 남는 사람이 있다면?", reaction: "왜 아쉬움이 남아?", kind: T },
  { key: "answer9", chapter: 2, prompt: "고마운 사람 TOP 5", reaction: "고마운 사람이 그렇게나 많다니!", kind: L(5) },
  { key: "answer10", chapter: 3, prompt: "올해 가장 많이 들은 노래는? (연말 결산 기능을 참고해 봐!)", reaction: "어떤 가수의 노래를 제일 많이 들었을까?", kind: T, placeholder: "예: 아이유 - 밤편지" },
  { key: "answer11", chapter: 3, prompt: "올해의 노래 TOP 3만 꼽자면?", reaction: "흠 이 세 개에서 어떤 향이 나는 것 같아?", kind: L(3) },
  { key: "answer12", chapter: 3, prompt: "올해 가장 좋았던 영상은? 링크를 붙여도 좋아!", reaction: "어떤 사람한텐 youtube 기록이 완전 비밀이기도 하대", kind: T },
  { key: "answer13", chapter: 3, prompt: "가장 큰 영향을 미친 영상이 있어?", reaction: "없을 수도 있지...", kind: T },
  { key: "answer14", chapter: 3, prompt: "2027년에 들을 첫 곡은?", reaction: "가취 들어요~~~", kind: T, placeholder: "예: 가수 - 곡" },
  { key: "answer15", chapter: 4, prompt: "올해의 책을 하나 꼽는다면? (안 읽었어도 괜찮아!)", reaction: "올해의 책이구나!", kind: T },
  { key: "answer16", chapter: 4, prompt: "내년에 읽을 책 하나만 써보자! 내년에 꼭 읽어야해.", reaction: "꼭 읽어야지!", kind: T },
  { key: "answer17", chapter: 4, prompt: "올해의 영화 하나만! 딱 떠오르는 것, 아니면 너를 울렸던 것 ~", reaction: "없다고 하지마", kind: T },
  { key: "answer18", chapter: 4, prompt: "내년에 보고 싶은 영화나 기다리는 영화 있어?", reaction: "가치볼래?우하하", kind: T },
  { key: "answer19", chapter: 5, prompt: "올해의 소울푸드 소개 좀 시켜줘", reaction: "사줘", kind: T },
  { key: "answer20", chapter: 5, prompt: "칭찬받았거나 들었던 얘기 중에 좋았던 거 있어?! 나만 있나? 난 캡쳐본도 있어", reaction: "증빙자료 있지?!", kind: T },
  { key: "answer21", chapter: 5, prompt: "올해의 취미는 뭐였어?", reaction: "취미가 멋진데!", kind: T },
  { key: "answer22", chapter: 5, prompt: "올해 새로 시작한 취미가 있어?", reaction: "취미가 생겼구나!", kind: T },
  { key: "answer23", chapter: 5, prompt: "내년엔 어떤 걸 도전해보고 싶어? 커리어적으로 말고 just for fun~", reaction: "나도 가취해", kind: T },
  { key: "answer24", chapter: 5, prompt: "올해 깨달은 것 한 가지, 또는 작년과 달라진 점이 있다면?", reaction: "그걸 알게 된 것만으로도 한 해 값을 했어.", kind: T },
];

export const QUESTION_CHAPTERS: ChapterInfo[] = [
  { no: 1, title: "올해의 순간", english: "CHAPTER ONE", image: "/img/river_0.webp", href: "/river/1" },
  { no: 2, title: "사람", english: "CHAPTER TWO", image: "/img/river_2.webp", href: "/river/2" },
  { no: 3, title: "노래와 영상", english: "CHAPTER THREE", image: "/img/river_3.webp", href: "/river/3" },
  { no: 4, title: "책과 영화", english: "CHAPTER FOUR", image: "/img/river_4.webp", href: "/river/4" },
  { no: 5, title: "맛과 취미", english: "CHAPTER FIVE", image: "/img/river_5.webp", href: "/river/5" },
];
export const PHOTO_CHAPTER: ChapterInfo = { no: 6, title: "사진", english: "CHAPTER SIX", image: "/img/river_6.webp", href: "/river/6" };
export const CLOSING_CHAPTER: ChapterInfo = { no: 7, title: "마치며", english: "EPILOGUE", image: "/img/river_6.webp", href: "/river/end" };

export function questionsOf(ch: ChapterNo): Question[] {
  return QUESTIONS.filter((q) => q.chapter === ch);
}

export function chapterInfo(no: number): ChapterInfo {
  if (no === 6) return PHOTO_CHAPTER;
  if (no === 7) return CLOSING_CHAPTER;
  return QUESTION_CHAPTERS[no - 1];
}

export function chapterLabel(info: ChapterInfo): string {
  return info.no === 7 ? info.title : `${info.no}장 · ${info.title}`;
}
