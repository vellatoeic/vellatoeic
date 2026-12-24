import "server-only";
import { listReplayPasses, type Application } from "./db";
import { classCohortNow } from "./classCohort";
import { passActive, teaserCohort, type ReplayPass } from "./replay";

// 로그인한 학생의 다시보기 상태: 지금 쓸 수 있는 수강권 + (수강권이 없으면) 구매 안내를 보여줄 달
export async function replayState(apps: Application[], today: string): Promise<{ passes: ReplayPass[]; teaser: string | null; show: boolean }> {
  if (apps.length === 0) return { passes: [], teaser: null, show: false };
  const all = await listReplayPasses({ appIds: apps.map((a) => a.id) });
  const passes = all.filter((p) => passActive(p, today));
  const teaser = teaserCohort(apps, passes, await classCohortNow(today), today);
  return { passes, teaser, show: passes.length > 0 || !!teaser };
}
