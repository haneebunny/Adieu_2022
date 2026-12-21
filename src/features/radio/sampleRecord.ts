import { normalizeAnswers } from "../record/normalize";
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
    ...overrides,
  };
}
