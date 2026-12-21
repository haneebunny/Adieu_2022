import { answerKeys } from "../record/constants";
import { DRAFT_KEY, KV, NAME_KEY, OLDER_KEY, PREVIOUS_KEY } from "../record/storage";
import type { Photos } from "../record/types";
import { loadStoredPhotos, toPhotos } from "../photoUpload/photoStorage";

export type SubmissionPayload = {
  name: string;
  draftId: string;
  answers: Record<string, string>;
  photos: Photos | null;
  previousPublicId: string | null;
  olderPublicId: string | null;
  secret: string;
};

/** 답은 localStorage 원문 그대로 보낸다(배열 JSON 문자열 포함). 정규화는 서버가 한다. */
export function collectSubmission(storage: KV, secret: string): SubmissionPayload {
  const answers: Record<string, string> = {};
  for (const key of answerKeys()) answers[key] = storage.getItem(key) || "";
  return {
    name: (storage.getItem(NAME_KEY) || "").trim(),
    draftId: storage.getItem(DRAFT_KEY) || "",
    answers,
    photos: toPhotos(loadStoredPhotos(storage)),
    previousPublicId: storage.getItem(PREVIOUS_KEY) || null,
    olderPublicId: storage.getItem(OLDER_KEY) || null,
    secret,
  };
}
