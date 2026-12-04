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

export default function TourMap({ places }: { places: TourPlace[] }) {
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
        {/* 벨라토익 세계 (2026-12-04 Vella: 줄 세운 느낌 말고 가상의 공간처럼): 구불구불한 길 + 흩어진 건물 (연두색 땅은 뺐어요 — 하늘색 바탕 그대로). 현장↔불라방은 지붕 위 선으로 이어요 */}
        <svg className="tour-road pc" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path d="M-5 34 C 22 24, 30 54, 50 50 S 80 34, 105 46" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity=".9" />
          <path d="M50 50 C 45 66, 60 78, 42 105" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity=".9" />
          <path d="M50 50 C 66 58, 78 60, 105 72" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".9" />
          <path d="M-5 34 C 22 24, 30 54, 50 50 S 80 34, 105 46" fill="none" stroke="#9fd8f5" strokeWidth=".6" strokeDasharray="2 2" />
          <path d="M50 50 C 45 66, 60 78, 42 105" fill="none" stroke="#9fd8f5" strokeWidth=".6" strokeDasharray="2 2" />
          <path d="M50 50 C 66 58, 78 60, 105 72" fill="none" stroke="#9fd8f5" strokeWidth=".6" strokeDasharray="2 2" />
          <path d="M40 8 Q 49.5 -3 59 8" fill="none" stroke="#2b8fc7" strokeLinecap="round" vectorEffect="non-scaling-stroke" style={{ strokeWidth: 3 }} />
        </svg>
        {/* 휴대폰: 진짜 지도처럼 여러 갈래 길이 엇갈려요 (2026-12-04 Vella: 꽉 차고 나열된 느낌 말고 지도 느낌으로) */}
        <svg className="tour-road ph" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <g fill="none" stroke="#fff" strokeLinecap="round" opacity=".85">
            <path d="M-5 23 C 30 19, 60 27, 105 22" strokeWidth="2.2" />
            <path d="M18 -5 C 30 20, 62 40, 46 62 S 58 90, 40 105" strokeWidth="6.5" />
            <path d="M105 44 C 70 46, 40 50, -5 47" strokeWidth="2.2" />
            <path d="M78 -5 C 88 28, 60 52, 86 72 S 80 96, 96 105" strokeWidth="4.5" />
            <path d="M-5 71 C 30 74, 70 68, 105 73" strokeWidth="2.2" />
            <path d="M-5 92 C 26 88, 60 96, 105 90" strokeWidth="2.2" />
          </g>
          <path d="M18 -5 C 30 20, 62 40, 46 62 S 58 90, 40 105" fill="none" stroke="#9fd8f5" strokeWidth=".8" strokeDasharray="1 1.3" />
          <path d="M29 3.4 Q 50 -0.6 71 5" fill="none" stroke="#2b8fc7" strokeLinecap="round" vectorEffect="non-scaling-stroke" style={{ strokeWidth: 3 }} />
        </svg>
        <Tree className="tour-tree t1" /><Tree className="tour-tree t2" /><Tree className="tour-tree t3" /><Tree className="tour-tree t4" /><Tree className="tour-tree t5" /><Tree className="tour-tree t6" /><Tree className="tour-tree t7" /><Tree className="tour-tree t8" /><Tree className="tour-tree t9" /><Tree className="tour-tree t10" />
        {/* 현장 수업 ↔ 불라방: 같은 수업을 실시간으로 잇는다는 표시 (지붕 위 점선 가운데) */}
        <div className="tour-bridge" aria-hidden="true"><span>↔ 같은 수업 · 실시간</span></div>
        <div className="tour-sign"><b>VELLA TOEIC</b><i>{SLOGAN}</i></div>
        {/* 지도 위를 천천히 지나가는 구름 (건물 앞을 가볍게 덮고 지나가요 · 누르는 데는 방해 안 돼요) */}
        <Cloud className="tour-fog f1" /><Cloud className="tour-fog f2" /><Cloud className="tour-fog f3" />
        {places.map((p) => {
          return (
            <Link key={p.id} href={`/tour/${p.id}`} className={`tour-place p-${p.id}${visited.includes(p.id) ? " seen" : ""}`} aria-label={`${p.name} 들어가기`}>
              {p.id === "finder" && !visited.includes(p.id) && <span className="tour-start">여기부터!</span>}
              <PlaceArt id={p.id} eager />
              <span className="tour-tag"><b>{p.name}</b><small>{p.tag}</small></span>
            </Link>
          );
        })}
      </div>
      <p className="tour-hint">건물을 눌러 들어가 보세요 · {visited.length}/{places.length}곳 방문</p>

      {/* 목록으로도 보기: 지도가 주인공이라 접어 둬요 (화면 읽기 도구 · 작은 화면용) */}
      <details className="tour-listbox">
        <summary>목록으로 보기</summary>
        <ul className="tour-list">
          {places.map((p) => (
            <li key={p.id}><Link href={`/tour/${p.id}`}><b>{p.name}</b><span>{p.tag}</span><i aria-hidden="true">›</i></Link></li>
          ))}
        </ul>
      </details>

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
