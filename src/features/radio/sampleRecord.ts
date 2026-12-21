import { normalizeAnswers } from "../record/normalize";
import type { RadioAi } from "../record/radioAi";
import type { ReflectionRecord } from "../record/types";

export const SAMPLE_ANSWERS_RAW: Record<string, unknown> = {
  answer1: "버텼다",
  answer2: "버스를 놓쳤는데 다음 버스가 바로 왔을 때",
  answer3: ["제주 여행", "이사", "첫 월급"],
  answer4: "엄마",
  answer5: "팀장님",
  answer6: "민지",
  answer7: "옆자리 동료",
  answer8: "고등학교 친구",
  answer9: ["엄마", "민지", "수현"],
  answer10: "밤산책 - 새벽 노래",
  answer11: ["윤슬밴드 - 여름 끝", "구름섬 - 첫눈", "밤산책 - 새벽 노래"],
  answer12: "고양이 영상",
  answer13: "강연 영상",
  answer14: "구름섬 - 첫눈",
  answer15: "작은 숲의 일기",
  answer16: "바다로 가는 길",
  answer17: "빛의 정류장",
  answer18: "겨울 기차 2",
  answer19: "떡볶이",
  answer20: "너랑 있으면 편해",
  answer21: "러닝",
  answer22: "도자기",
  answer23: "서핑",
};

/** 2025 형식: 배열이 JSON 문자열로 저장돼 있다. */
export const SAMPLE_PAST_RAW: Record<string, unknown> = {
  answer1: "달렸다",
  answer11: '["윤슬밴드 - 여름 끝","오래된 노래"]',
  answer14: "밤산책 - 새벽 노래",
  answer16: "작은 숲의 일기",
  answer18: "겨울 기차",
  answer19: "떡볶이",
  answer23: "도자기",
};

/** 2024 형식(2025와 같은 문항 체계). 미리보기 ?older=1과 테스트에 쓴다. */
export const SAMPLE_OLDER_RAW: Record<string, unknown> = {
  answer1: "걸었다",
  answer11: '["구름섬 - 첫눈","오래된 노래"]',
  answer14: "윤슬밴드 - 여름 끝",
  answer16: "겨울 바다",
  answer18: "겨울 기차",
  answer19: "김밥",
  answer23: "러닝",
};

export function sampleRecord(overrides: Partial<ReflectionRecord> = {}): ReflectionRecord {
  return {
    publicId: "sunnyotter1234",
    name: "지우",
    answers: normalizeAnswers(SAMPLE_ANSWERS_RAW),
    reflectionYear: 2026,
    photos: {
      main: "https://res.cloudinary.com/dhui5qhc7/image/upload/sample.jpg",
      more: [],
    },
    songVideoId: "dQw4w9WgXcQ",
    previousPublicId: null,
    olderPublicId: null,
    radioAi: null,
    ...overrides,
  };
}

/** 미리보기 ?ai=1과 테스트용으로 손으로 쓴 AI 문장. 실제 API는 부르지 않는다. */
export const SAMPLE_RADIO_AI: RadioAi = {
  corners: {
    "1": '"버텼다", 세 글자에 일 년이 다 들어 있네요. 버틴 사람한테는 박수부터 드리는 게 순서죠.',
    "2": '"제주 여행"부터 "첫 월급"까지, 버스 한 대 놓친 날의 행운도 다 같이 기억해 둘게요.',
    "3": '"엄마"는 연락처 단골에 고마운 사람 명단까지, 올해도 2관왕이시네요.',
    "4": '"밤산책 - 새벽 노래"는 목록에도 또 있던데요. 이 정도면 올해의 주제가라고 불러도 되겠어요.',
    "5": '"고양이 영상"으로 웃고 "강연 영상"으로 마음을 고쳐 잡은, 균형 잡힌 한 해였어요.',
    "6": '"떡볶이"로 버티고 "도자기"로 마음을 빚은 한 해 같기도 해요. 매운 맛 뒤엔 손맛이죠.',
    "7": '"너랑 있으면 편해", 이 말 들은 날은 집에 가는 길이 좀 가벼우셨겠어요.',
    "8": '"걸었다", "달렸다", 그리고 "버텼다". 지우 님 발걸음이 해마다 단단해지고 있네요.',
    "9": '"서핑"까지 예보에 올라왔으니, 내년엔 파도 소식도 기다려 보겠습니다.',
  },
  letter: [
    "지우 님, 오늘 사연 정말 고마웠어요.",
    '"버텼다"고 적으셨지만, 제 귀에는 잘 지냈다는 말로도 들렸어요.',
    '"엄마", "민지", "수현" 님 이름을 부를 때 스튜디오가 조금 따뜻해졌거든요.',
    '"떡볶이" 한 접시와 "러닝" 한 바퀴로 하루를 다시 세우던 날들도 다 잘하신 거예요.',
    "내년 이맘때도 이 주파수에서 기다릴게요. 그때도 사연 한 통 부탁드려요.",
  ],
  flow: [
    '2024년엔 "걸었다", 2025년엔 "달렸다", 올해는 "버텼다". 걸음이 점점 힘이 붙었어요.',
    '작년에 해 보겠다던 "도자기"가 올해 새 취미가 됐네요. 말한 걸 해내는 분이에요.',
    '소울푸드는 "김밥"에서 "떡볶이"로, 입맛은 바뀌어도 든든하게 챙겨 드신 건 그대로예요.',
  ],
};
