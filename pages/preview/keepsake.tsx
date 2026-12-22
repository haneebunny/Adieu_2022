import { GetServerSideProps } from "next";
import { useRouter } from "next/router";
import { useMemo } from "react";
import KeepsakeCard from "../../src/features/radio/KeepsakeCard";
import { sampleRecord } from "../../src/features/radio/sampleRecord";

export const getServerSideProps: GetServerSideProps = async () =>
  process.env.NODE_ENV === "production" ? { notFound: true } : { props: {} };

/**
 * 기념 카드 「오늘의 방송표」 미리보기(개발 때만).
 * ?long=1: 긴 이름·제목·신청곡(줄바꿈과 말줄임 확인). ?none=1: 제목·신청곡·고마운 사람이 모두 "없다"는 답
 */
export default function KeepsakePreview() {
  const { query } = useRouter();
  const long = query.long === "1";
  const none = query.none === "1";
  const record = useMemo(() => {
    const base = sampleRecord();
    if (long) {
      return sampleRecord({
        name: "김아주긴이름을가진친구",
        answers: {
          ...base.answers,
          answer1: "넘어지고 또 일어나면서 결국은 끝까지 걸어간 한 해였고 생각보다 많이 웃었다",
          answer10: "아주아주긴밴드이름의 오케스트라 - 겨울밤 창가에 앉아 듣는 아주 길고 긴 노래 제목 (Remastered 2026 Version)",
          answer9: ["우리 동네 작은 빵집 사장님과 그 집 고양이 두 마리"],
        },
      });
    }
    if (none) {
      return sampleRecord({ answers: { ...base.answers, answer1: "글쎄...", answer10: "", answer11: ["딱히"], answer9: ["없는 것 같아"] } });
    }
    return base;
  }, [long, none]);
  return (
    <main style={{ minHeight: "100vh", background: "#070605", padding: "40px 0", display: "flex", justifyContent: "center" }}>
      <KeepsakeCard record={record} />
    </main>
  );
}
