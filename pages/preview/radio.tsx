import { GetServerSideProps } from "next";
import { useRouter } from "next/router";
import Radio from "../../src/features/radio/Radio";
import { normalizeAnswers } from "../../src/features/record/normalize";
import { sampleRecord, SAMPLE_PAST_RAW } from "../../src/features/radio/sampleRecord";

export const getServerSideProps: GetServerSideProps = async () =>
  process.env.NODE_ENV === "production" ? { notFound: true } : { props: {} };

export default function RadioPreview() {
  const { query } = useRouter();
  const withPast = query.past === "1";
  return (
    <Radio
      record={sampleRecord({ previousPublicId: withPast ? "old1234" : null })}
      past={withPast ? normalizeAnswers(SAMPLE_PAST_RAW) : null}
    />
  );
}
