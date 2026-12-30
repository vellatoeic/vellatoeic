import "server-only";
import { todayKST } from "./config";
import { getSetting } from "./db";
import { holidaysOf, scheduleDays } from "./classCalendar";
import { SCHEDULE_CLASSES, scheduleKey, schoolDaysFor, type ScheduleClass } from "./schedule";
import { shiftMonth, signupMonthsFor } from "./signupMonths";

async function startAllDays(cohort: string) {
  const [raw, holidays] = await Promise.all([getSetting(scheduleKey(cohort, "start-all")), holidaysOf(cohort)]);
  return schoolDaysFor(raw, cohort, "start-all").filter((d) => !holidays[d]);
}

// 오늘 신청서에서 고를 수 있는 수강 월
export async function signupMonths(today = todayKST()) {
  const thisCohort = today.slice(0, 7);
  const [a, b] = await Promise.all([startAllDays(thisCohort), startAllDays(shiftMonth(thisCohort, 1))]);
  return signupMonthsFor(today, a, b);
}

// 관리 화면 기본 기수: 관리자가 정한 '현재 모집 기수'가 없으면 지금 신청받는 달 중 늦은 달
export async function autoRecruitCohort(today = todayKST()) {
  return (await signupMonths(today)).at(-1)?.cohort ?? thisMonth(today);
}
const thisMonth = (today: string) => today.slice(0, 7);

// [불라방] 탭(택배·데스크 수령)·할 일 알림이 볼 기수: 모집 기수 + 수업 기수 + 지금 신청받는 달
// (2026-12-15 Vella: 모집 기수 설정이 12월인 채로 1월 신청을 받아 1월 불라방 학생이 명단에 안 보였어요 → 신청받는 달은 설정과 상관없이 항상 포함)
export async function bookCohorts(recruit: string, classNow: string): Promise<string[]> {
  let open: string[] = [];
  try { open = (await signupMonths()).map((m) => m.cohort); } catch { open = []; }
  return [...new Set([recruit, classNow, ...open])].sort();
}

// 손으로 정해 둔 모집 기수: 그 달 모든 반 수업이 끝난 다음 날부터 다음 달로 (여러 달 지나도 따라가요)
export async function advanceRecruit(cohort: string, today = todayKST()): Promise<string> {
  let c = cohort;
  for (let i = 0; i < 24; i++) {
    const last = (await Promise.all((Object.keys(SCHEDULE_CLASSES) as ScheduleClass[]).map((k) => scheduleDays(c, k)))).flat().sort().at(-1);
    if (!last || today <= last) return c;
    c = shiftMonth(c, 1);
  }
  return c;
}
