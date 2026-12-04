import "server-only";
import { cache } from "react";
import { getSetting, getSpecialRegistrationsFor, listCurrentNotices, listNoticeReads, listSpecialLectures, type Application } from "./db";
import { specialDeadlineNotices } from "./specialPopups";
import { courseEndNotices, type CourseEndInput } from "./courseEndPopups";
import { viewInfo } from "./viewWindowServer";
import { shiftMonth } from "./signupMonths";
import { activeStudentApps } from "./student";
import { day4Of, isForEveryone, isLive, liveFor, week1LastDay, myNotices, popupNotices, readKey, seenStorageKey, type Notice } from "./notices";
import { classDaysOf, scheduleDays } from "./classCalendar";
import { scheduleClassFor } from "./schedule";
import { studentStartDay } from "./studentDays";
import { todayKST } from "./config";
import { classAppsFor, classCohortNow } from "./classCohort";
import { safe } from "./safe";

// 공지를 판단할 때 쓰는 학생 신청: 이번 모집 기수 신청(없으면 가장 최근 기수)
// others = 수업 기수가 아닌 다른 달 신청 (수강 월을 고른 공지에서만 같이 봐요: 11월 수업 중인 학생의 12월 신청 등)
export async function noticeIdentity(): Promise<{ loggedIn: boolean; apps: Application[]; others: Application[] }> {
  const { loggedIn, apps } = await activeStudentApps();
  if (apps.length === 0) return { loggedIn, apps: [], others: [] };
  // 수업 기수(날짜 기준)의 신청으로 공지 대상을 판단해요
  const mine = (await safe("noticeIdentity.classAppsFor", () => classAppsFor(apps), { cohort: null, apps })).apps;
  return { loggedIn, apps: mine, others: apps.filter((a) => !mine.includes(a)) };
}

// '@study' 링크는 관리자 설정의 스터디 인증 게시판 주소로 바꿔요. (주소가 없으면 버튼을 숨겨요)
export async function withLinks(list: Notice[]) {
  const study = await getSetting("study_board_url");
  return list.map((n) => ({ ...n, link_url: n.link_url === "@study" ? study || null : n.link_url }));
}

// 홈·강의실·🔔에서 쓰는 공지 묶음
export async function noticeSummary() {
  const today = todayKST();
  const [{ loggedIn, apps, others }, all] = await Promise.all([noticeIdentity(), listCurrentNotices(today)]); // 게시 중인 공지만 읽어요
  if (!loggedIn || apps.length === 0) {
    // 로그인 안 한 방문자: '전체' 공지만, 기기당 한 번 (확인 여부는 브라우저에 저장)
    // (매달 반복 공지는 개강일을 알 수 없는 방문자에게는 띄우지 않아요)
    const everyone = all.filter((n) => isForEveryone(n) && !n.repeat_monthly && isLive(n, today));
    const visitorCohort = await classCohortNow(today);
    return {
      loggedIn: false, cohort: visitorCohort,
      popups: await withLinks(everyone.filter((n) => n.popup)), unread: 0,
      visitorKeys: everyone.map((n) => seenStorageKey(n, visitorCohort)),
    };
  }
  // 반복 공지용: 학생 첫 수업일(반 개강일, 중간 등록생은 신청 후 첫 수업일)
  const students = await safe("notice.studentStart", () => Promise.all(apps.map(async (a) => { const days = await classDaysOf(a); return { ...a, start: studentStartDay(days, a.created_at), week1End: day4Of(await scheduleDays(a.cohort, scheduleClassFor(a.course, "all"))) ?? week1LastDay(days) }; })), apps.map((a) => ({ ...a, start: null as string | null })));
  const cohort = apps[0].cohort;
  const reads = new Set((await listNoticeReads({ appIds: apps.map((a) => a.id) })).flatMap((r) => (r.cohort ? [r.notice_id, `${r.notice_id}:${r.cohort}`] : [r.notice_id])));
  const mine = myNotices(all, students, today, others);
  return {
    loggedIn: true, cohort,
    popups: [
      ...(await safe("courseEndPopups", () => courseEndPopups(today), [])),
      ...(await safe("specialPopups", () => specialPopups(), [])),
      ...(await withLinks(popupNotices(all, students, reads, today, others))),
    ],
    unread: mine.filter((n) => liveFor(n, students, today) && !reads.has(readKey(n, cohort))).length,
    visitorKeys: [] as string[],
  };
}

// 특강 마감 안내 팝업: 로그인한 학생의 모든 납부 신청 기준, 아직 신청 안 한 공개 특강만 (확인은 기기에 특강id로 남겨요)
async function specialPopups() {
  const { apps } = await activeStudentApps();
  const [events, regs] = await Promise.all([listSpecialLectures(), getSpecialRegistrationsFor(apps.map((a) => a.id))]);
  return specialDeadlineNotices(events, apps, regs);
}

// 종강일 자동 연장 공지: 로그인한 학생의 납부 완료 신청을 기수별로 (그 기수 가장 늦은 종강일 ~ 열람 마감일)
async function courseEndPopups(today: string) {
  const { apps } = await activeStudentApps();
  const paid = apps.filter((a) => a.status === "paid" || a.status === "shipped");
  const info = await viewInfo(paid);
  const byCohort = new Map<string, CourseEndInput>();
  for (const a of paid) {
    const w = info.get(a.id)!;
    byCohort.set(a.cohort, { cohort: a.cohort, end: w.end, until: w.until, kind: a.kind, hasNext: apps.some((x) => x.cohort === shiftMonth(a.cohort, 1)) });
  }
  return courseEndNotices([...byCohort.values()], today);
}

// 레이아웃·팝업에서 쓰는 안전한 공지 묶음: 실패하면 공지 없이 화면을 그대로 보여줘요
export const EMPTY_NOTICE = { loggedIn: false, cohort: "", popups: [] as Notice[], unread: 0, visitorKeys: [] as string[] };
// 한 요청 안에서 레이아웃·팝업이 같은 결과를 함께 써요 (두 번 계산하지 않아요)
export const safeNoticeSummary = cache(() => safe("noticeSummary", () => noticeSummary(), EMPTY_NOTICE, 5000));
