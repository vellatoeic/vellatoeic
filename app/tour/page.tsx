import TourMap from "./TourMap";
import { PLACES } from "./places";
import "./tour.css";

// 벨라토익 둘러보기 (시범 화면, 2026-12-02 Vella): 처음 온 방문자·비수강생용 홍보 화면이자 인스타 소개글 링크 모음 대신.
// 아직 메뉴에 걸지 않았고 검색에도 안 나와요(noindex). 확인 뒤 첫 화면 '둘러보기' 탭으로 넣을 예정.
export const metadata = { title: "벨라토익 둘러보기 · vella_toeic", description: "부산 서면 토익 벨라토익. 현장 수업 · 불라방 · 인강을 지도에서 둘러보세요.", robots: { index: false } };

// ?v=1 = 비교용: ChatGPT 그림을 넣기 전, 직접 그린 그림 버전
export default async function TourPage({ searchParams }: { searchParams: Promise<{ v?: string }> }) {
  const drawn = (await searchParams).v === "1";
  return (
    <div className="tour-wrap">
      <header className="tour tour-head">
        <span className="k">처음 오셨나요?</span>
        <h1>벨라토익 둘러보기</h1>
        <p>궁금한 건물을 눌러 들어가 보세요. 수업 방법부터 후기까지 한눈에 볼 수 있어요.</p>
      </header>
      {drawn && <p className="tour" style={{ textAlign: "center", fontSize: ".85rem", color: "#4c7189" }}>비교용 화면이에요 · 직접 그린 그림 버전 · <a href="/tour" style={{ textDecoration: "underline", fontWeight: 700 }}>수채 그림 버전 보기</a></p>}
      <TourMap places={PLACES} drawn={drawn} />
    </div>
  );
}
