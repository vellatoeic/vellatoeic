import { SIGNUP } from "./places";

// 수강 신청 유도 (2026-12-20 Vella: 인스타 소개글 링크로 들어온 사람이 예전 링크 모음처럼 바로 신청으로 이어지게 — '지도'보다 신청이 먼저 보이게)
// 2026-12-22 Vella: 글이 너무 많아요 → 버튼 두 개만. 지도 화면에는 등록한 학생용 한 줄만 더(registered).
// 지도 화면 맨 위와 건물 화면 아래에 같은 모양으로 넣어요. 두 버튼은 YBM 서면 등록 페이지(현장 / 불라방)로 새 창.
export default function SignupCta({ registered = false }: { registered?: boolean }) {
  return (
    <section className="tour-cta" aria-label="수강 신청">
      <div className="tour-cta-row">
        <a className="tour-btn main" href={SIGNUP.onsite} target="_blank" rel="noopener noreferrer">현장 수강 신청</a>
        <a className="tour-btn main" href={SIGNUP.live} target="_blank" rel="noopener noreferrer">불라방 수강 신청</a>
      </div>
      {registered && <p className="tour-cta-sub">이미 등록했다면 <a href="/">교재 신청 · 강의실</a></p>}
    </section>
  );
}
