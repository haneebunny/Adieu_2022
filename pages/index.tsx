import Head from "next/head";
import CoverPage from "../src/features/journal/CoverPage";

/* 첫 주소(/)에서 바로 밤의 일기장 첫 화면을 연다. /river도 같은 화면이다. */
export default function Home() {
  return (
    <>
      <Head>
        <title>Adieu, 2026</title>
        <meta name="description" content="올해를 천천히 적어 내려가는 밤" />
      </Head>
      <CoverPage />
    </>
  );
}
