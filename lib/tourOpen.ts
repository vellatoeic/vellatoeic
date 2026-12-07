// 벨라토익 둘러보기(/tour) 도입 스위치 (2026-12-07 Vella: 도입 준비)
// TOUR_LIVE를 true로 바꾸면 운영 사이트에서 한꺼번에 켜져요: 머리 메뉴 · 메뉴 서랍 · 첫 화면 '처음이에요' 카드의 [둘러보기] + 검색 노출(noindex 해제 · sitemap).
// 미리보기 주소(Vercel Preview)와 로컬(TOUR_PREVIEW=1)에서는 켠 모습을 먼저 볼 수 있어요. 서버에서만 읽어요(브라우저 쪽 코드는 값을 내려받아 써요).
const TOUR_LIVE = true; // 2026-12-07 Vella: 스위치 켜
export const TOUR_OPEN = TOUR_LIVE || process.env.VERCEL_ENV === "preview" || process.env.TOUR_PREVIEW === "1";
export const TOUR_PATHS = ["/tour", "/tour/center", "/tour/live", "/tour/online", "/tour/plaza", "/tour/finder", "/tour/theater", "/tour/exam", "/tour/teacher"];
