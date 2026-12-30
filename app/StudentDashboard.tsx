import StudentPopups from "@/components/StudentPopups";
import LiveEnter from "@/components/LiveEnter";
import Link from "next/link";
import CrossInvite from "@/components/CrossInvite";
import MergeInvite from "@/components/MergeInvite";
import { todayKST } from "@/lib/config";
import RemindPopup from "@/components/RemindPopup";
import "./dashboard.css";
import Icon from "@/components/Icon";
import StudentTabBar from "@/components/StudentTabBar";
import NoticePopupHost from "@/components/notices/NoticePopupHost";
import AudioPopup from "@/components/audio/AudioPopup";
import AddToHome from "@/components/AddToHome";
import { COURSES, KINDS, TIME_SLOTS, TRACKS, missionTotal, slotIcon } from "@/lib/config";
import { specialDay } from "@/lib/special";
import type { Dashboard } from "@/lib/dashboard";
import PreCourseCard from "@/components/PreCourseCard";
import { dayLabelKo } from "@/lib/viewWindow";
import { studyEligible } from "@/lib/study";
import { vocaEligible } from "@/lib/vocaGame";

// 학생 대시보드 (로그인한 이번 달 수강생의 첫 화면). 데이터는 lib/dashboard.ts studentDashboard.
// 토스처럼 깔끔하게: 흰 카드 · 큰 숫자 · 오른쪽 화살표 목록. 움직임: 카드가 차례로 올라오고 진행 링이 차올라요.

const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;

function Row({ href, icon, title, sub, right, external }: { href: string; icon: string; title: string; sub?: string; right?: React.ReactNode; external?: boolean }) {
  const inner = (
    <>
      <Icon name={icon} size={36} />
      <span className="sd-row-txt">
        <b>{title}</b>
        {sub && <small>{sub}</small>}
      </span>
      {right}
      <Icon name={external ? "external" : "chevronRight"} size={16} className="sd-chev" />
    </>
  );
  return external
    ? <a href={href} target="_blank" rel="noopener noreferrer" className="sd-row">{inner}</a>
    : <Link href={href} className="sd-row">{inner}</Link>;
}

function Ring({ done, total }: { done: number; total: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const off = c * (1 - done / Math.max(1, total));
  return (
    <div className="sd-ring">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r={r} className="sd-ring-bg" />
        <circle cx="60" cy="60" r={r} className="sd-ring-fg" strokeDasharray={c} strokeDashoffset={off} style={{ "--c": c } as React.CSSProperties} />
      </svg>
      <div className="sd-ring-txt"><b>{done}</b><span>/ {total}회</span></div>
    </div>
  );
}

export default function StudentDashboard({ d, profileTodo = false }: { d: Dashboard; profileTodo?: boolean }) {
  const a = d.app;
  const slot = a.slot;
  const title = d.dStart !== null
    ? <>개강까지 <em>D-{d.dStart}</em></>
    : d.dEnd !== null
      ? d.dEnd === 0 ? <>오늘 <em>종강</em>이에요</> : <>종강까지 <em>D-{d.dEnd}</em></>
      : <>{d.cohortMonth}월 수업이 끝났어요</>;

  return (
    <div className="sd wide">
      <NoticePopupHost />
      <CrossInvite apps={d.apps} />
      <MergeInvite apps={d.apps} />
      <StudentPopups items={d.popups} />
      {d.audio && d.audio.count > 0 && <AudioPopup cohort={a.cohort} end={d.audio.end} />}

      {a.receipt_status === "retry" && <RemindPopup storageKey={`vella-receipt-popup:${todayKST()}`} title="수강증을 다시 올려 주세요" body={"전에 올린 사진이 YBM 수강증 화면이 아니었어요.\n안내된 수강증(파란 카드)을 확인하고 다시 올려 주세요."} href="/class/receipt" cta="수강증 다시 올리기" />}
      {a.receipt_status === "retry" && (
        <Link href="/class/receipt" className="block rounded-3xl border-2 border-red-300 bg-red-50 p-4 text-center">
          <b className="block font-jua text-xl text-red-600">안내된 수강증 확인 후 재업로드 해 주세요!</b>
          <span className="mt-1 block text-sm text-red-500">전에 올린 사진이 YBM 수강증 화면이 아니었어요. 눌러서 다시 올려 주세요 ›</span>
        </Link>
      )}
      <header className="sd-head">
        <p className="sd-hello">안녕하세요, {d.name}님{a.student_no && <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 align-middle text-xs font-bold text-sky-deep shadow-[0_1px_0_#d5ecf9]">개인번호 <b className="tabular-nums tracking-widest text-sky-ink">{a.student_no}</b></span>}</p>
        <h1>{d.cohortMonth}월 강의실</h1>
        <p className="sd-chips">
          <span className="sd-chip">{COURSES[a.course].label} {TRACKS[a.track]}</span>
          {slot && <span className="sd-chip"><Icon name={slotIcon(slot)} size={16} />{TIME_SLOTS[slot]}</span>}
          <span className="sd-chip"><Icon name={a.kind === "onsite" ? "school" : "laptop"} size={16} />{KINDS[a.kind].short}</span>
        </p>
      </header>

      {profileTodo && (
        <Link href="/welcome" className="sd-card sd-notice">
          <Icon name="people" size={36} />
          <span className="sd-row-txt"><b>내 정보 입력이 남았어요</b><small>휴대폰 · 목표 점수 · 공부 이유 · 1분이면 끝나요</small></span>
          <Icon name="chevronRight" size={16} className="sd-chev" />
        </Link>
      )}

      {d.pendingCount > 0 && (
        <Link href="/class" className="sd-card sd-notice">
          <Icon name="hourglass" size={36} />
          <span className="sd-row-txt"><b>입금 확인 중인 신청이 {d.pendingCount}개 있어요</b><small>계좌·금액은 강의실에서 확인해요</small></span>
          <Icon name="chevronRight" size={16} className="sd-chev" />
        </Link>
      )}

      {/* 개강 전: '○월 수업 준비 중' 카드 (지난달 안내와 헷갈리지 않게, lib/preCourse.ts) */}
      {d.dStart !== null && d.first && <PreCourseCard pre={{ app: a, first: d.first, dStart: d.dStart }} chat={d.chat} />}

      {/* 컴퓨터(1024px 이상)에서는 왼쪽: 라이브·진행·오늘 할 일 / 오른쪽: 카드·단톡방·메뉴 (휴대폰은 위아래 그대로) */}
      <div className="sd-cols">
      <div className="sd-main">
      {/* 라이브: 수업 10분 전~종료까지 빨갛게 (강의실과 같은 규칙) */}
      {d.live.open ? (
        d.live.link ? (
          <>
          <LiveEnter href={d.live.link} copy={a.kind === "online" ? d.name : undefined} className="sd-live on">
            <Icon name="livedot" size={30} className="vt-pulse" />
            <span className="sd-row-txt"><b>라이브 입장</b><small>{d.live.label} · 눌러서 입장해요</small></span>
            <Icon name="chevronRight" size={18} className="sd-chev" />
          </LiveEnter>
          {a.kind === "online" && <p className="rounded-2xl bg-[#fff8dc] px-3 py-2 text-center text-sm leading-relaxed text-[#7a5a00]">입장하면 유튜브 채팅창에 <b>이름({d.name})</b>을 남겨 주세요. 버튼을 누르면 이름이 복사돼서 붙여넣기만 하면 돼요!</p>}
          </>
        ) : (
          <Link href="/class" className="sd-live soon">
            <Icon name="livedot" size={30} className="vt-pulse" />
            <span className="sd-row-txt"><b>라이브 곧 시작</b><small>{d.live.label} · 링크가 올라오면 바로 입장해요</small></span>
          </Link>
        )
      ) : (
        <Link href="/class" className="sd-live">
          <Icon name="live" size={34} />
          <span className="sd-row-txt"><b>다음 라이브</b><small>{d.live.next ?? "이번 달 라이브가 모두 끝났어요"}</small></span>
          <Icon name="chevronRight" size={16} className="sd-chev" />
        </Link>
      )}

      {/* 한 달 진행 */}
      <section className="sd-card sd-progress">
        <Ring done={d.done} total={d.days.length} />
        <div>
          <p className="sd-eyebrow">한 달 최단 프로젝트</p>
          <h2>{title}</h2>
          {d.first && d.last && <p className="sd-muted">{md(d.first)} ~ {md(d.last)} · 총 {d.days.length}회</p>}
          <p className="sd-stats">
            <span><Icon name="cloud" size={18} />출석 <b>{d.attendance}</b></span>
            <span><Icon name="star" size={18} />숙제 별 <b>{d.stars}</b></span>
          </p>
        </div>
      </section>

      {/* 오늘 할 일 */}
      <section className="sd-card">
        <h3 className="sd-title">{d.isClassDay ? "오늘 할 일" : "다음 수업"}</h3>
        {d.isClassDay ? (
          <ul className="sd-todo">
            <li className={d.attendedToday ? "ok" : ""}>
              <Icon name={d.attendedToday ? "check" : "qr"} size={26} />
              <span>{d.attendedToday ? "출석 완료" : "출석 · 수업 화면의 QR을 찍어요"}</span>
            </li>
            <li>
              <Icon name="homework" size={26} />
              <span>숙제 · 스티커판에서 사진으로 내고 별 받기</span>
              <Link href="/class#sticker" className="sd-link">스티커판</Link>
            </li>
            {d.tests && d.tests.today > 0 && (
              <li className={d.tests.todayDone === d.tests.today ? "ok" : ""}>
                <Icon name={d.tests.todayDone === d.tests.today ? "check" : "stopwatch"} size={26} />
                <span>오늘의 테스트 {d.tests.todayDone}/{d.tests.today} 제출 · 23:59까지</span>
                <Link href="/class#tests" className="sd-link">내기</Link>
              </li>
            )}
          </ul>
        ) : (
          <p className="sd-big">{d.next ? specialDay(d.next) : "이번 달 수업이 모두 끝났어요"}</p>
        )}
      </section>

      </div>
      <div className="sd-side">
      {/* 카드 묶음 */}
      <div className="sd-grid">
        {d.tests && (
          <Link href={d.tests.missed > 0 ? "/class/tests" : "/class#tests"} className="sd-card sd-mini">
            <Icon name="stopwatch" size={40} />
            <b>데일리 테스트</b>
            <small>{d.tests.missed > 0 ? `밀린 테스트 ${d.tests.missed}개` : d.tests.today > 0 ? `오늘 ${d.tests.todayDone}/${d.tests.today} 제출` : "밀린 테스트 없음"}</small>
          </Link>
        )}
        {d.specials.length > 0 ? (
          <Link href="/special" className="sd-card sd-mini">
            <Icon name="mic" size={40} />
            <b>{d.specials[0].label} 특강</b>
            <small>{d.specials[0].state === "confirmed" ? "신청 확정" : d.specials[0].state === "pending" ? "보증금 입금 대기" : "신청할 수 있어요"}</small>
            {d.specials[0].badge && <em className="sd-badge">{d.specials[0].badge}</em>}
          </Link>
        ) : (
          <Link href="/special" className="sd-card sd-mini">
            <Icon name="mic" size={40} />
            <b>특강</b>
            <small>신청 · 다시 보기</small>
          </Link>
        )}
        {d.audio && (
          <Link href="/class/files" className="sd-card sd-mini">
            <Icon name="headphones" size={40} />
            <b>LC 음원 {d.audio.count}개</b>
            <small>{d.audio.count === 0 ? "올라오면 알려드려요" : `${md(d.audio.end)}까지 · D-${d.audio.left}`}</small>
          </Link>
        )}
        <Link href="/class/scores" className="sd-card sd-mini">
          <Icon name="trophy" size={40} />
          <b>모의고사 성적</b>
          <small>회차별 점수 보기</small>
        </Link>
        {d.mission < missionTotal(a.cohort) && (
          <Link href="/mission" className="sd-card sd-mini">
            <Icon name="clipboard" size={40} />
            <b>첫 수업 미션 {d.mission}/{missionTotal(a.cohort)}</b>
            <small>다 하면 웰컴 배지</small>
          </Link>
        )}
      </div>

      {/* 그 달 단톡방 (달마다 새 방, 개강 전날 ~ 열람 마감일, lib/preCourse.ts) */}
      {d.chat?.state === "open" && (
        <a href={d.chat.url} target="_blank" rel="noreferrer" className="sd-card sd-notice">
          <Icon name="chat" size={36} />
          <span className="sd-row-txt"><b>{Number(d.chat.cohort.slice(5, 7))}월 벨라토익 단톡방</b><small>{d.chat.code ? `참여코드 ${d.chat.code}` : "눌러서 들어가요"}</small></span>
          <Icon name="external" size={16} className="sd-chev" />
        </a>
      )}
      {d.chat && d.chat.state !== "open" && (
        <div className="sd-card sd-notice opacity-80">
          <Icon name="chat" size={36} />
          <span className="sd-row-txt"><b>{Number(d.chat.cohort.slice(5, 7))}월 벨라토익 단톡방</b><small>{d.chat.state === "soon" ? `${dayLabelKo(d.chat.opensOn)}부터 여기서 들어갈 수 있어요` : "링크가 곧 여기에 올라와요"}</small></span>
        </div>
      )}

      <section className="sd-card sd-menu">
        <Row href="/class" icon="star" title="강의실 들어가기" sub="스티커판 · 강의 다시 보기 · 숙제" />
        {/* 단어 게임 (2026-12-09 Vella): 모든 반 */}
        {d.audio && <Row href="/class/files" icon="headphones" title="자료실" sub="LC 음원 받기" />}
        {vocaEligible(d.app) && <Row href="/class/voca" icon="reading" title="단어 게임" sub="단어일기를 게임하듯 외워요" />}
        {/* 스터디 인증 바로가기 (2026-12-07 Vella): 문풀반 RC를 듣는 학생만 */}
        {studyEligible(d.app) && <Row href="/class/study" icon="people" title="스터디 인증" sub="조 스터디 · 셀프 스터디 올리기" />}
        {d.tests && <Row href="/class/tests" icon="chart" title="내 테스트 기록" sub="점수 그래프 · 밀린 테스트" />}
        <Row href="/class/scores" icon="trophy" title="내 모의고사 성적" sub="총점 · 틀린 문항" />
        <Row href="/special" icon="mic" title="특강" sub="신청 · 자료 · 실시간 입장" />
        <Row href="/notices" icon="megaphone" title="공지" />
        <Row href="/class/faq" icon="book" title="수강생 자주 묻는 질문" />
        <Row href="/faq" icon="book" title="교재·신청 자주 묻는 질문" />
        <Row href="/?home=1" icon="school" title="벨라토익 홈" sub="소개 · 강좌 시간표" />
      </section>

      <AddToHome />
      </div>
      </div>
      <StudentTabBar />
    </div>
  );
}
