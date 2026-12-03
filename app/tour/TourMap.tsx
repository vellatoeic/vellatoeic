"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { SLOGAN } from "@/lib/config";
import Link from "next/link";
import { Cloud, StarArt, Tree } from "./TourArt";
import PlaceArt from "./PlaceArt";
import { type TourPlace } from "./places";
import { readVisited } from "./visited";

// 벨라토익 둘러보기 (2026-12-02 Vella, 학생에게 보이는 글에는 '마을'이라는 말을 쓰지 않아요: 처음 온 방문자·비수강생용 홍보 화면 · 인스타 링크 모음 대신)
// 구조만 참고(환영 인사 → 지도 → 장소 누르기)하고 그림·문구는 모두 벨라토익 것. 건물을 누르면 그 건물 화면(/tour/[id])으로 들어가요.
const SEEN = "vella-tour-welcome"; // 환영 인사: '일주일간 보지 않기'

export default function TourMap({ places, drawn = false }: { places: TourPlace[]; drawn?: boolean }) {
  const [welcome, setWelcome] = useState(false);
  const [skipWeek, setSkipWeek] = useState(false);
  const [visited, setVisited] = useState<string[]>([]);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    setVisited(readVisited());
    try { const until = Number(localStorage.getItem(SEEN) ?? 0); if (!(until > Date.now())) setWelcome(true); } catch { setWelcome(true); }
  }, []);
  useEffect(() => {
    document.body.style.overflow = welcome ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [welcome]);
  const closeWelcome = () => {
    if (skipWeek) { try { localStorage.setItem(SEEN, String(Date.now() + 7 * 86400000)); } catch { /* 저장이 안 돼도 닫혀요 */ } }
    setWelcome(false);
  };

  return (
    <div className="tour">
      <div className="tour-scene">
        <Cloud className="tour-cloud c1" /><Cloud className="tour-cloud c2" /><Cloud className="tour-cloud c3" />
        {/* 지도 위 길 */}
        <svg className="tour-road" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path d="M-5 30 C 25 20, 30 50, 50 48 S 80 30, 105 42" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".75" />
          <path d="M50 48 C 46 66, 60 76, 40 104" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".75" />
          <path d="M-5 30 C 25 20, 30 50, 50 48 S 80 30, 105 42" fill="none" stroke="#9fd8f5" strokeWidth=".6" strokeDasharray="2 2" />
          <path d="M50 48 C 46 66, 60 76, 40 104" fill="none" stroke="#9fd8f5" strokeWidth=".6" strokeDasharray="2 2" />
        </svg>
        <Tree className="tour-tree t1" /><Tree className="tour-tree t2" /><Tree className="tour-tree t3" /><Tree className="tour-tree t4" />
        {/* 현장 수업 ↔ 불라방: 같은 수업을 실시간으로 잇는다는 표시 (2026-12-02 Vella) */}
        <div className="tour-bridge" aria-hidden="true"><i /><span>같은 수업 · 실시간</span><i /></div>
        <div className="tour-sign"><span>토익의 시작</span><b>VELLA TOEIC</b><i>{SLOGAN}</i></div>
        {places.map((p) => {
          return (
            <Link key={p.id} href={`/tour/${p.id}`} className={`tour-place p-${p.id}${visited.includes(p.id) ? " seen" : ""}`} aria-label={`${p.name} 들어가기`}>
              <PlaceArt id={p.id} eager drawn={drawn} />
              <span className="tour-tag"><b>{p.name}</b><small>{p.tag}</small></span>
            </Link>
          );
        })}
      </div>
      <p className="tour-hint">건물을 눌러 들어가 보세요 · {visited.length}/{places.length}곳 방문</p>

      {/* 목록으로도 보기 (지도가 작게 보이는 화면 · 화면 읽기 도구용) */}
      <ul className="tour-list">
        {places.map((p) => (
          <li key={p.id}><Link href={`/tour/${p.id}`}><b>{p.name}</b><span>{p.tag}</span><i aria-hidden="true">›</i></Link></li>
        ))}
      </ul>

      {mounted && welcome && createPortal(
        <div className="tour-dim" role="dialog" aria-modal="true" aria-label="혼토익에 지친 모두 드루와!">
          <div className="tour-card tour-welcome">
            <div className="tour-welcome-art"><StarArt /></div>
            <p className="tour-kicker">토익의 시작, 벨라토익</p>
            <h2 className="tour-slogan">혼토익에 지친 모두 드루와!</h2>
            <p className="tour-text">토익 공부, 시작해 볼래요?</p>
            {/* 두 갈래 (2026-12-02 Vella): 처음 온 방문자는 지도로, 이미 등록한 학생은 사이트 첫 화면(교재 신청 · 강의실)으로 */}
            <div className="tour-choice">
              <button type="button" className="tour-btn main" onClick={closeWelcome}>시작할게요!<small>지도에서 둘러보기</small></button>
              <a href="/" className="tour-btn" onClick={closeWelcome}>등록 완료했어요<small>교재 신청 · 강의실로 가기</small></a>
            </div>
            <label className="tour-skip"><input type="checkbox" checked={skipWeek} onChange={(e) => setSkipWeek(e.target.checked)} /> 일주일간 보지 않기</label>
          </div>
        </div>, document.body)}
    </div>
  );
}
