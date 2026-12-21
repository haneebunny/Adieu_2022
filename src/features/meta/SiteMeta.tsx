import Head from "next/head";

/** 카톡·SNS 미리보기에 쓰는 절대 주소. 배포 주소가 바뀌면 next.config.js의 SITE_URL만 바꾼다. */
export const SITE_URL = (process.env.SITE_URL || "https://adieu-2026-haneebunnys-projects.vercel.app").replace(/\/$/, "");

export const META = {
  site: {
    title: "Adieu, 2026",
    description: "올해를 천천히 적어 내려가는 밤. 반딧불이 질문을 쓰고, 남긴 답은 빛이 되어 연말 라디오로 흘러요.",
    image: "/og/adieu-2026.jpg",
  },
  radio: {
    title: "Adieu FM 20.26 · 연말 라디오",
    description: "오늘 밤, 사연 하나가 도착했어요. 눌러서 방송을 들어 보세요.",
    image: "/og/adieu-fm.jpg",
  },
};

type Props = { title: string; description: string; image: string; path?: string };

/** 같은 key를 쓰므로 페이지에서 다시 쓰면 _app의 기본값을 덮어쓴다. */
export default function SiteMeta({ title, description, image, path }: Props) {
  const img = SITE_URL + image;
  return (
    <Head>
      <title key="title">{title}</title>
      <meta key="description" name="description" content={description} />
      <meta key="og:type" property="og:type" content="website" />
      <meta key="og:site_name" property="og:site_name" content="Adieu" />
      <meta key="og:title" property="og:title" content={title} />
      <meta key="og:description" property="og:description" content={description} />
      <meta key="og:image" property="og:image" content={img} />
      <meta key="og:image:width" property="og:image:width" content="1200" />
      <meta key="og:image:height" property="og:image:height" content="630" />
      {path !== undefined && <meta key="og:url" property="og:url" content={SITE_URL + path} />}
      <meta key="twitter:card" name="twitter:card" content="summary_large_image" />
      <meta key="twitter:title" name="twitter:title" content={title} />
      <meta key="twitter:description" name="twitter:description" content={description} />
      <meta key="twitter:image" name="twitter:image" content={img} />
    </Head>
  );
}
