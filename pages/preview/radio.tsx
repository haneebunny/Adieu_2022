import { GetServerSideProps } from "next";
import { useRouter } from "next/router";
import { useMemo } from "react";
import Radio from "../../src/features/radio/Radio";
import { normalizeAnswers } from "../../src/features/record/normalize";
import { sampleRecord, SAMPLE_PAST_RAW } from "../../src/features/radio/sampleRecord";

export const getServerSideProps: GetServerSideProps = async () =>
  process.env.NODE_ENV === "production" ? { notFound: true } : { props: {} };

// ?more=N: 추가 사진 N장(명장면 줄마다 한 장, 나머지는 더미). ?more=none: 사진 없음. ?a3=N: 명장면 목록을 N개로
const MORE = [2, 3, 4, 5, 6, 0, 2].map((n) => `/img/river_${n}.webp`);

export default function RadioPreview() {
  const { query } = useRouter();
  const withPast = query.past === "1";
  const more = typeof query.more === "string" ? query.more : "";
  const a3 = typeof query.a3 === "string" ? Number(query.a3) : NaN;
  const { record, past } = useMemo(() => {
    const photos =
      more === "none" ? null : { main: sampleRecord().photos.main, more: MORE.slice(0, Math.max(0, Number(more) || 0)) };
    const base = sampleRecord();
    const answers = isNaN(a3) ? base.answers : { ...base.answers, answer3: (base.answers.answer3 as string[]).slice(0, a3) };
    return {
      record: sampleRecord({ previousPublicId: withPast ? "old1234" : null, photos, answers }),
      past: withPast ? normalizeAnswers(SAMPLE_PAST_RAW) : null,
    };
  }, [withPast, more, a3]);
  return <Radio record={record} past={past} />;
}
