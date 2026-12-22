import { GetServerSideProps } from "next";
import { useRouter } from "next/router";
import { useMemo } from "react";
import Radio from "../../src/features/radio/Radio";
import { normalizeAnswers } from "../../src/features/record/normalize";
import {
  sampleRecord,
  SAMPLE_OLDER_RAW,
  SAMPLE_PAST_RAW,
  SAMPLE_RADIO_AI,
  SAMPLE_VIDEO_ANSWER,
  SAMPLE_VIDEOS,
} from "../../src/features/radio/sampleRecord";

export const getServerSideProps: GetServerSideProps = async () =>
  process.env.NODE_ENV === "production" ? { notFound: true } : { props: {} };

// ?more=N: 추가 사진 N장(명장면 줄마다 한 장, 나머지는 더미). ?more=none: 사진 없음. ?a3=N: 명장면 목록을 N개로
// ?past=1: 2025 기록 비교, ?older=1: 2024 기록(2년 전) 비교
// ?ai=1: 손으로 쓴 AI 한마디·끼어드는 말·편지·흐름과 봉인 때 찾아 둔 영상 정보(API는 부르지 않는다)
//   ai 없이 열면 영상 정보가 없는 예전 기록처럼 /api/video-meta로 제목을 찾는다. ?video=none: 영상 링크 없는 답
// ?none=1: "없는 것 같아..." 같은 답(관심 준 사람, 못 한 연락, 고마운 사람 한 칸)
// ?bgm=blocked: 배경음이 막힌 상태를 억지로 만든다(소리 켜기 칩 확인용). ?song=none: 신청곡 영상 없음
// 그림이 6장뿐이라 7번째는 주소만 다르게 한다(더미는 같은 주소를 한 번만 넣는다)
const MORE = [2, 3, 4, 5, 6, 0].map((n) => `/img/river_${n}.webp`).concat("/img/river_2.webp?2");

export default function RadioPreview() {
  const { query } = useRouter();
  const withPast = query.past === "1";
  const withOlder = query.older === "1";
  const more = typeof query.more === "string" ? query.more : "";
  const a3 = typeof query.a3 === "string" ? Number(query.a3) : NaN;
  const noSong = query.song === "none";
  const withAi = query.ai === "1";
  const noVideo = query.video === "none";
  const saidNone = query.none === "1";
  const { record, past, older } = useMemo(() => {
    const photos =
      more === "none" ? null : { main: sampleRecord().photos.main, more: MORE.slice(0, Math.max(0, Number(more) || 0)) };
    const base = sampleRecord();
    const answers = {
      ...base.answers,
      ...(noVideo ? {} : { answer12: SAMPLE_VIDEO_ANSWER }),
      ...(saidNone ? { answer7: "없는 것 같아...", answer8: "딱히", answer9: ["엄마", "없음", "민지", "수현"] } : {}),
      ...(isNaN(a3) ? {} : { answer3: (base.answers.answer3 as string[]).slice(0, a3) }),
    };
    return {
      record: sampleRecord({
        previousPublicId: withPast ? "old1234" : null,
        olderPublicId: withOlder ? "하니1234" : null, // 2024 id 일부는 한글(+숫자)이다
        photos,
        answers,
        ...(noSong ? { songVideoId: null } : {}),
        radioAi: withAi ? SAMPLE_RADIO_AI : null,
        videos: withAi && !noVideo ? SAMPLE_VIDEOS : null,
      }),
      past: withPast ? normalizeAnswers(SAMPLE_PAST_RAW) : null,
      older: withOlder ? normalizeAnswers(SAMPLE_OLDER_RAW) : null,
    };
  }, [withPast, withOlder, more, a3, noSong, withAi, noVideo, saidNone]);
  return <Radio record={record} past={past} older={older} bgmDebug={query.bgm === "blocked" ? "blocked" : undefined} />;
}
