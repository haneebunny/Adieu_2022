/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,
};

module.exports = {
  typescript: {
    ignoreBuildErrors: true, // 타입 오류 무시
  },
  eslint: {
    ignoreDuringBuilds: true, // ESLint 오류 무시
  },
  reactStrictMode: true,
  compiler: {
    emotion: true,
  },
  env: {
    // 카톡 미리보기 이미지 절대 주소용. Vercel 운영 주소가 있으면 그걸 쓴다.
    SITE_URL: process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "https://adieu-2026-haneebunnys-projects.vercel.app",
    basePath: "/Adieu_2022", // GitHub Pages에서 사용하는 경로
    assetPrefix: "/Adieu_2022", // 정적 자산 경로
  },
  images: {
    unoptimized: true, // 이미지 최적화 비활성화
  },
  // 첫 화면은 / 하나다. 예전 /river 링크로 와도 / 로 보낸다(장 페이지 /river/N 등은 그대로).
  async redirects() {
    return [{ source: "/river", destination: "/", permanent: false }];
  },
};
