import TourMap from "./TourMap";
import SignupCta from "./SignupCta";
import { PLACES } from "./places";
import { pageMeta } from "@/lib/seo";
import { TOUR_OPEN } from "@/lib/tourOpen";
import "./tour.css";

// 벨라토익 둘러보기 (시범 화면, 2026-12-02 Vella): 처음 온 방문자·비수강생용 홍보 화면이자 인스타 소개글 링크 모음 대신.
// 도입 스위치(lib/tourOpen.ts)를 켜기 전에는 메뉴에 없고 검색에도 안 나와요(noindex). 켜면 메뉴 · 첫 화면 [둘러보기] + 검색 노출.
const TITLE = "벨라토익 둘러보기 | 부산 서면 토익", DESC = "부산 서면 토익 벨라토익을 지도로 둘러보세요. 현장 수업 · 불라방 · 인강 · 특강 · 후기를 한눈에 볼 수 있어요.";
export const metadata = TOUR_OPEN ? pageMeta(TITLE, DESC, "/tour") : { title: TITLE, description: DESC, robots: { index: false } };

// 기본 = 하늘색 · 흰색 한 계열 지도 (2026-12-07 Vella가 고름 · 다녀온 건물은 원래 색 그림으로 바뀌어요). ?look=1 = 예전 수채 지도(비교용 — 확정되면 지워요)
export default async function TourPage({ searchParams }: { searchParams: Promise<{ look?: string }> }) {
  const tone = (await searchParams).look !== "1";
  return (
    <div className="tour-wrap">
      <header className="tour tour-head">
        <span className="k">토익의 시작, 벨라토익</span>
        <h1>벨라토익 둘러보기</h1>
        {/* 문장 중간에서 줄이 잘리지 않게 문장마다 한 덩어리 (2026-12-07 Vella: '들어가 보세요.'에서 줄 바꿈) */}
        <p>필요한 것만 제대로, 한 달 16회 토익 수업</p>
      </header>
      {/* 신청이 먼저 (2026-12-20 Vella: 지도보다 수강 신청으로 바로 이어지게) → 그 아래 지도는 '더 알아보기' */}
      <div className="tour tour-top"><SignupCta /></div>
      <p className="tour tour-maplead"><span className="tour-nb">더 알아보고 싶다면 건물을 눌러 보세요.</span> <span className="tour-nb">수업 방법부터 후기까지 한눈에 볼 수 있어요.</span></p>
      {!tone && <p className="tour-compare">예전 수채 지도예요 · <a href="/tour">지금 지도 보기</a></p>}
      <TourMap places={PLACES} tone={tone} />
    </div>
  );
}
