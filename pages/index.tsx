import CoverPage from "../src/features/journal/CoverPage";
import SiteMeta, { META } from "../src/features/meta/SiteMeta";

/* 첫 주소(/)에서 바로 밤의 일기장 첫 화면을 연다. */
export default function Home() {
  return (
    <>
      <SiteMeta {...META.site} path="/" />
      <CoverPage />
    </>
  );
}
