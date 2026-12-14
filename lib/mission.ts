import "server-only";
import { listMissions, type Application, type Mission } from "./db";
import { activeStudentApps } from "./student";
import { classAppsFor } from "./classCohort";
import { todayKST } from "./config";
import { cohortOpenAt } from "./viewWindowServer";
import { missionOpening } from "./studentDays";
import { safe } from "./safe";

export { MISSION_STEPS, introDone, missionCount, missionFor, type MissionStep } from "./missionRules";
import { missionFor } from "./missionRules";

// 로그인한 학생의 미션 대상 신청(가장 최근 기수)과 현재 미션 기록
// open = 그 달 개강일이 됐는지(그 전에는 미션 화면이 잠기고 저장도 안 돼요), start = 개강일
export async function studentMission(): Promise<{ app: Application; mission: Mission | null; start: string | null; open: boolean } | null> {
  const { apps } = await activeStudentApps();
  if (apps.length === 0) return null;
  // 수업 기수(날짜 기준)의 신청에 기록해요. 다음 달을 미리 신청했어도 이번 달 신청으로.
  const app = [...(await classAppsFor(apps)).apps].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  const missions = await listMissions(apps.map((a) => a.id));
  const openAt = await safe("mission.openAt", () => cohortOpenAt(app.cohort), null as string | null);
  return { app, mission: missionFor(app.id, missions), ...missionOpening(openAt?.slice(0, 10) ?? null, todayKST()) };
}
