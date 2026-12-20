"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { SLOGAN } from "@/lib/config";
import Link from "next/link";
import { Cloud, Tree } from "./TourArt";
import PlaceArt from "./PlaceArt";
import { SIGNUP, type TourPlace } from "./places";
import { enterTour, readVisited } from "./visited";

// 벨라토익 둘러보기 (2026-12-02 Vella, 학생에게 보이는 글에는 '마을'이라는 말을 쓰지 않아요: 처음 온 방문자·비수강생용 홍보 화면 · 인스타 링크 모음 대신)
// 구조만 참고(환영 인사 → 지도 → 장소 누르기)하고 그림·문구는 모두 벨라토익 것. 건물을 누르면 그 건물 화면(/tour/[id])으로 들어가요.
const SEEN = "vella-tour-welcome"; // 환영 인사: '일주일간 보지 않기'
const SEEN_NOW = "vella-tour-welcome-now"; // 이번 방문에 이미 본 환영 인사 (2026-12-07 Vella: 처음 들어올 때만 — 건물에 들어갔다 돌아와도 다시 안 떠요 · 브라우저 탭을 닫으면 지워져요)

// tone = 하늘색 · 흰색 지도(기본). 다녀온 건물은 원래 색 그림으로 바뀌어요 (2026-12-07 Vella: 누른 장소는 바뀌게)
export default function TourMap({ places, tone = true }: { places: TourPlace[]; tone?: boolean }) {
  const [welcome, setWelcome] = useState(false);
  const [skipWeek, setSkipWeek] = useState(false);
  const [visited, setVisited] = useState<string[]>([]);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    enterTour(); // 새로 들어온 것이면 다녀온 기록을 지우고 색 없는 지도부터
    setVisited(readVisited());
    try { const until = Number(localStorage.getItem(SEEN) ?? 0); if (!(until > Date.now()) && !sessionStorage.getItem(SEEN_NOW)) setWelcome(true); } catch { setWelcome(true); }
  }, []);
  useEffect(() => {
    document.body.style.overflow = welcome ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [welcome]);
  const q = tone ? "" : "?look=1"; // 예전 수채 지도(비교용)에서 들어가면 건물 화면도 수채로 이어져요
  const closeWelcome = () => {
    try { sessionStorage.setItem(SEEN_NOW, "1"); } catch { /* 저장이 안 돼도 닫혀요 */ }
    if (skipWeek) { try { localStorage.setItem(SEEN, String(Date.now() + 7 * 86400000)); } catch { /* 저장이 안 돼도 닫혀요 */ } }
    setWelcome(false);
  };

  return (
    <div className={`tour${tone ? " tone-blue" : ""}`}>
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
        {/* 휴대폰: 드라마 사이트 휴대폰 지도와 같은 짜임 (2026-12-04 Vella: 표처럼 보이지 않게) — 길은 가로줄이 아니라 비스듬히 꺾이며 이어지는 골목길 */}
        <svg className="tour-road ph" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <g fill="none" stroke="#fff" strokeLinecap="round" strokeLinejoin="round" opacity=".8" strokeWidth="2.6">
            <path d="M-5 31 L 37 27 L 61 15 L 70 -5" />
            <path d="M37 27 L 45 43 L 105 49" />
            <path d="M-5 37 L 13 43 L 45 43" />
            <path d="M45 43 L 41 69 L 12 77 L -5 73" />
            <path d="M41 69 L 63 83 L 105 91" />
            <path d="M73 46 L 69 63 L 87 79 L 105 77" />
            <path d="M12 77 L 21 105" />
            <path d="M63 83 L 55 105" />
            <path d="M61 15 L 105 20" />
          </g>
          <path d="M27 3.6 Q 50 0 75 7" fill="none" stroke="#2b8fc7" strokeLinecap="round" vectorEffect="non-scaling-stroke" style={{ strokeWidth: 3 }} />
        </svg>
        <Tree className="tour-tree t1" /><Tree className="tour-tree t2" /><Tree className="tour-tree t3" /><Tree className="tour-tree t4" /><Tree className="tour-tree t5" /><Tree className="tour-tree t6" /><Tree className="tour-tree t7" /><Tree className="tour-tree t8" /><Tree className="tour-tree t9" /><Tree className="tour-tree t10" />
        {/* 현장 수업 ↔ 불라방: 같은 수업을 실시간으로 잇는다는 표시 (지붕 위 점선 가운데) */}
        <div className="tour-bridge" aria-hidden="true"><span>↔ 같은 수업 · 실시간</span></div>
        <div className="tour-sign"><b>VELLA TOEIC</b><i>{SLOGAN}</i></div>
        {/* 지도 위를 천천히 지나가는 구름 (건물 앞을 가볍게 덮고 지나가요 · 누르는 데는 방해 안 돼요) */}
        <Cloud className="tour-fog f1" /><Cloud className="tour-fog f2" /><Cloud className="tour-fog f3" />
        {places.map((p) => {
          const seen = visited.includes(p.id);
          return (
            <Link key={p.id} href={`/tour/${p.id}${q}`} className={`tour-place p-${p.id}${seen ? " seen" : ""}`} aria-label={`${p.name} 들어가기${seen ? " (다녀온 곳)" : ""}`}>
              {p.id === "finder" && !seen && <span className="tour-start">여기부터!</span>}
              <span className="tour-pic"><PlaceArt id={p.id} eager tone={tone} />{tone && seen && <PlaceArt id={p.id} eager over />}</span>
              <span className="tour-tag"><b>{p.name}</b><small>{p.tag}</small></span>
            </Link>
          );
        })}
      </div>
      {/* 문장 중간에서 잘리지 않게 (2026-12-07 Vella): 휴대폰은 두 줄(안내 / 색 안내 · 방문 수), 컴퓨터는 한 줄 */}
      <p className="tour-hint"><span className="tour-nb l1">건물을 눌러 들어가 보세요</span><span className="sep"> · </span><span className="tour-nb">{tone && <>다녀온 건물은 색이 입혀져요 · </>}{visited.length}/{places.length}곳 방문</span></p>

      {/* 목록으로도 보기: 지도가 주인공이라 접어 둬요 (화면 읽기 도구 · 작은 화면용) */}
      <details className="tour-listbox">
        <summary>목록으로 보기</summary>
        <ul className="tour-list">
          {places.map((p) => (
            <li key={p.id}><Link href={`/tour/${p.id}${q}`}><b>{p.name}</b><span>{p.tag}</span><i aria-hidden="true">›</i></Link></li>
          ))}
        </ul>
      </details>

      {mounted && welcome && createPortal(
        <div className="tour-dim" role="dialog" aria-modal="true" aria-label="혼토익에 지친 모두 드루와!">
          <div className="tour-card tour-welcome">
            {/* 환영 인사 그림 (2026-12-07 Vella가 준 캐릭터 그림 · 바탕을 지운 투명 그림, 예전에는 별 그림) */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <div className="tour-welcome-art"><img src="/img/tour/welcome.webp?v=1" alt="" width={326} height={520} className="tour-img" decoding="async" draggable={false} /></div>
            <p className="tour-kicker">토익의 시작, 벨라토익</p>
            <h2 className="tour-slogan">혼토익에 지친 모두 드루와!</h2>
            {/* 두 갈래 (2026-12-02 Vella): 처음 온 방문자는 지도로, 이미 등록한 학생은 사이트 첫 화면(교재 신청 · 강의실)으로 */}
            {/* 2026-12-20 Vella: 첫 팝업에서 바로 수강 신청으로 — 신청 두 버튼이 먼저, 둘러보기 · 등록 완료는 그 아래 작게 */}
            <p className="tour-choice-t">수강 신청하러 가기</p>
            <div className="tour-choice two">
              <a className="tour-btn main" href={SIGNUP.onsite} target="_blank" rel="noopener noreferrer" onClick={closeWelcome}>현장 강의 <span aria-hidden="true">↗</span><small>서면센터 강의실에서</small></a>
              <a className="tour-btn main" href={SIGNUP.live} target="_blank" rel="noopener noreferrer" onClick={closeWelcome}>불라방 <span aria-hidden="true">↗</span><small>집에서 실시간 라이브</small></a>
            </div>
            <div className="tour-choice two sub">
              <button type="button" className="tour-btn" onClick={closeWelcome}>먼저 둘러볼게요<small>지도에서 둘러보기</small></button>
              <a href="/" className="tour-btn" onClick={closeWelcome}>등록 완료했어요<small>교재 신청 · 강의실</small></a>
            </div>
            <label className="tour-skip"><input type="checkbox" checked={skipWeek} onChange={(e) => setSkipWeek(e.target.checked)} /> 일주일간 보지 않기</label>
          </div>
        </div>, document.body)}
    </div>
  );
}
