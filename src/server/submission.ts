import { QUESTION_SET_VERSION, REFLECTION_YEAR } from "../features/record/constants";
import { DRAFT_ID_PATTERN } from "../features/record/draft";
import { asList, asText, normalizeAnswers } from "../features/record/normalize";
import type { RadioAi } from "../features/record/radioAi";
import type { Answers, Photos } from "../features/record/types";
import type { VideoMeta } from "../features/record/video";
import { CLOUDINARY_URL_PREFIX } from "../features/photoUpload/cloudinary";
import { MAX_MORE, MIN_MORE } from "../features/photoUpload/uploadQueue";
import { isRecordId } from "../features/record/recordId";
import { MAX_SECRET_LENGTH, MIN_SECRET_LENGTH, normalizeSecret, secretLength } from "./secret";

export type CleanSubmission = {
  name: string;
  draftId: string;
  answers: Answers;
  photos: Photos;
  previousPublicId: string | null;
  olderPublicId: string | null;
  secret: string;
};

type Result = { ok: true; value: CleanSubmission } | { ok: false; message: string };

const isPhotoUrl = (v: unknown): v is string => typeof v === "string" && v.indexOf(CLOUDINARY_URL_PREFIX) === 0;

export function validateSubmission(body: unknown): Result {
  const b = (body || {}) as Record<string, any>;
  const name = typeof b.name === "string" ? b.name.trim() : "";
  if (!name || name.length > 40) return { ok: false, message: "이름을 확인해 주세요." };
  const draftId = typeof b.draftId === "string" ? b.draftId : "";
  if (!DRAFT_ID_PATTERN.test(draftId)) return { ok: false, message: "처음 화면부터 다시 시작해 주세요." };
  const photos = b.photos;
  if (
    !photos ||
    !isPhotoUrl(photos.main) ||
    !Array.isArray(photos.more) ||
    photos.more.length < MIN_MORE ||
    photos.more.length > MAX_MORE ||
    !photos.more.every(isPhotoUrl)
  ) {
    return { ok: false, message: `대표 사진 1장과 사진 ${MIN_MORE}~${MAX_MORE}장이 필요해요.` };
  }
  const secret = typeof b.secret === "string" ? normalizeSecret(b.secret) : "";
  const length = secretLength(secret);
  if (length < MIN_SECRET_LENGTH || length > MAX_SECRET_LENGTH) {
    return { ok: false, message: `비밀 단어는 ${MIN_SECRET_LENGTH}~${MAX_SECRET_LENGTH}자로 정해 주세요.` };
  }
  const previousPublicId = isRecordId(b.previousPublicId) ? b.previousPublicId : null;
  const olderPublicId = isRecordId(b.olderPublicId) ? b.olderPublicId : null;
  return {
    ok: true,
    value: {
      name,
      draftId,
      answers: normalizeAnswers(b.answers && typeof b.answers === "object" ? b.answers : {}),
      photos: { main: photos.main, more: photos.more },
      previousPublicId,
      olderPublicId,
      secret,
    },
  };
}

export function songKeyword(answers: Answers): string {
  return asText(answers.answer10) || asList(answers.answer11)[0] || "";
}

export function idInput(s: CleanSubmission) {
  return {
    name: s.name,
    soulFood: asText(s.answers.answer19),
    otherAnswers: ["answer1", "answer2", "answer4", "answer5"].map((k) => asText(s.answers[k])).filter(Boolean),
  };
}

export function buildResponseDoc(
  s: CleanSubmission,
  extra: {
    publicId: string;
    songVideoId: string | null;
    previousPublicId: string | null;
    olderPublicId: string | null;
    /** 봉인 때 AI가 쓴 라디오 문장. 실패하면 null */
    radioAi: RadioAi | null;
    /** answer12·answer13 유튜브 영상 정보. 없으면 null */
    videos?: Record<string, VideoMeta> | null;
    createdAt: unknown;
  }
): Record<string, unknown> {
  return {
    publicId: extra.publicId,
    name: s.name,
    ...s.answers,
    reflectionYear: REFLECTION_YEAR,
    questionSetVersion: QUESTION_SET_VERSION,
    photos: s.photos,
    songVideoId: extra.songVideoId,
    previousPublicId: extra.previousPublicId,
    olderPublicId: extra.olderPublicId,
    radioAi: extra.radioAi,
    videos: extra.videos && Object.keys(extra.videos).length ? extra.videos : null,
    draftId: s.draftId,
    createdAt: extra.createdAt,
  };
}
