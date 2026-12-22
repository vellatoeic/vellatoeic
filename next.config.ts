import type { NextConfig } from "next";

// 수강증 글자 읽기(tesseract.js)는 워커 파일을 경로로 찾아서 묶지 않아요(serverExternalPackages).
// 파일 추적이 워커 쪽 require를 못 따라가서, 수강증을 읽는 신청서 페이지(/guide/[kind]) 서버 함수에 직접 실어요.
// 이게 빠지면 배포 뒤 "Cannot find module"로 글자 읽기가 멈춰요(신청은 '선생님 확인'으로 계속 받아요).
const TESSERACT_FILES = [
  "./node_modules/tesseract.js/src/**",
  "./node_modules/tesseract.js-core/**",
  "./node_modules/bmp-js/**",
  "./node_modules/is-url/**",
  "./node_modules/idb-keyval/**",
  "./node_modules/regenerator-runtime/**",
  "./node_modules/zlibjs/**",
  "./node_modules/wasm-feature-detect/**",
];

const nextConfig: NextConfig = {
  serverExternalPackages: ["tesseract.js"],
  outputFileTracingIncludes: { "/guide/*": TESSERACT_FILES, "/special": TESSERACT_FILES, "/class/receipt": TESSERACT_FILES, "/admin/receipt-bench": TESSERACT_FILES }, // /special = 특강 네이버 후기 캡처 읽기 · /class/receipt = 수강증 다시 올리기 · /admin/receipt-bench = 수강증 속도 시험
  // 숙제 사진·수강증 업로드 (휴대폰에서 줄여서 보내지만 여유 있게)
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  // 보안 머리말 (2026-12-16 Vella: 정보가 새어 나가지 않게): 다른 사이트가 우리 화면을 틀 안에 넣어 속이지 못하게 · 자료(드라이브)·유튜브로 넘어갈 때 우리 주소를 넘기지 않게 · 파일 종류를 멋대로 추측하지 않게
  // 도메인 이사 (2026-12-23): 옛 주소로 오면 새 주소 같은 화면으로 영구 이동(308). 주소는 lib/config.ts SITE_URL · OLD_SITE_URL과 같게.
  // /api/ 아래는 옮기지 않아요 — 입금 문자 단축어(/api/bank-sms)·첫토익 성적(/api/firsttoeic)은 POST라 이동되면 깨질 수 있고,
  // 로그인(/api/auth)은 옛 주소로 등록된 돌아오는 주소가 계속 받아야 해요. 미리보기 주소(…-git-….vercel.app)는 해당 없음.
  async redirects() {
    return [{ source: "/:path((?!api/).*)", has: [{ type: "host", value: "vellatoeic.vercel.app" }], destination: "https://www.vellatoeic.com/:path", permanent: true }];
  },
  async headers() {
    const base = [
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    ];
    const hidden = [...base, { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }, { key: "Referrer-Policy", value: "no-referrer" }];
    return [
      { source: "/:path*", headers: base },
      // 수강생·관리 화면은 검색에 남지 않게 + 밖으로 나가는 링크에 주소를 아예 안 넘겨요
      ...["/class/:path*", "/admin/:path*", "/my/:path*", "/api/:path*", "/mission/:path*", "/special/:path*", "/live", "/me"].map((source) => ({ source, headers: hidden })),
    ];
  },
};
export default nextConfig;
