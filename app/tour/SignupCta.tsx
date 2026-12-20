import Link from "next/link";
import { SIGNUP } from "./places";

// 수강 신청 유도 (2026-12-20 Vella: 인스타 소개글 링크로 들어온 사람이 예전 링크 모음처럼 바로 신청으로 이어지게 — '지도'보다 신청이 먼저 보이게)
// 지도 화면 맨 위와 건물 화면 아래에 같은 모양으로 넣어요. 두 버튼은 YBM 서면 등록 페이지(현장 / 불라방)로 새 창.
export default function SignupCta({ small = false }: { small?: boolean }) {
  return (
    <section className={`tour-cta${small ? " sm" : ""}`} aria-label="수강 신청">
      <p className="tour-cta-t">수강 신청하러 가기</p>
      <div className="tour-cta-row">
        <a className="tour-btn main" href={SIGNUP.onsite} target="_blank" rel="noopener noreferrer">현장 강의 <span aria-hidden="true">↗</span><small>서면센터 강의실에서</small></a>
        <a className="tour-btn main" href={SIGNUP.live} target="_blank" rel="noopener noreferrer">불라방 <span aria-hidden="true">↗</span><small>집에서 실시간 라이브</small></a>
      </div>
      <p className="tour-cta-sub">
        <span className="tour-nb">어떤 반이 맞을지 모르겠다면 <Link href="/tour/finder">반 찾기</Link></span>
        <span className="sep"> · </span>
        <span className="tour-nb">이미 등록했다면 <a href="/">교재 신청 · 강의실</a></span>
      </p>
    </section>
  );
}
