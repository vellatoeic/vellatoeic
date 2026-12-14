import "server-only";
import { listMissions, type Application, type Mission } from "./db";
import { activeStudentApps } from "./student";
import { classAppsFor } from "./classCohort";
import { missionHasChat, todayKST } from "./config";
import { classDaysOf } from "./classCalendar";
import { missionOpening } from "./studentDays";
import { safe } from "./safe";

// 첫 수업 미션 3개: 소개 · 블로그 서로이웃 · 인스타 팔로우 (네이버 카페 가입은 2026-11-30에 뺐어요: 숙제를 사이트에서 내요. 예전 기록 cafe_at 칸은 그대로 둬요)
export const MISSION_STEPS = ["intro_at", "blog_at", "insta_at"] as const;
export type MissionStep = (typeof MISSION_STEPS)[number];

// cohort를 주면 1월 수업부터의 네 번째 미션(그 달 단톡방 들어가기)까지 세요. 전체 개수는 config missionTotal(cohort).
export function missionCount(m: Mission | null | undefined, cohort?: string) {
  if (!m) return 0;
  return MISSION_STEPS.filter((k) => m[k]).length + (cohort && missionHasChat(cohort) && m.chat_cohort === cohort ? 1 : 0);
}

// 이 신청의 미션 기록. 이번 달 기록이 없으면 같은 학생의 가장 최근 기록을 이어받아요(지난달에 한 미션은 다시 안 해도 돼요).
export function missionFor(appId: string, missions: Mission[]) {
  return missions.find((m) => m.app_id === appId)
    ?? [...missions].sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0]
    ?? null;
}

// 로그인한 학생의 미션 대상 신청(가장 최근 기수)과 현재 미션 기록
// open = 첫 수업 날이 됐는지(그 전에는 미션 화면이 잠기고 저장도 안 돼요), start = 그 학생 첫 수업일
export async function studentMission(): Promise<{ app: Application; mission: Mission | null; start: string | null; open: boolean } | null> {
  const { apps } = await activeStudentApps();
  if (apps.length === 0) return null;
  // 수업 기수(날짜 기준)의 신청에 기록해요. 다음 달을 미리 신청했어도 이번 달 신청으로.
  const app = [...(await classAppsFor(apps)).apps].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  const missions = await listMissions(apps.map((a) => a.id));
  const days = await safe("mission.days", () => classDaysOf(app), [] as string[]);
  return { app, mission: missionFor(app.id, missions), ...missionOpening(days, app.created_at, todayKST()) };
}
