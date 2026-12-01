import "server-only";
import { deletePhotosBefore, getSetting, setSetting } from "./db";
import { todayKST } from "./config";
import { classCohortNow } from "./classCohort";
import { scheduleDays } from "./classCalendar";

// 숙제 사진 보관: 그 달 사진은 다음 달 개강 전날까지 (2026-11-29 Vella). 다음 달 첫 수업일이 되면 지난달까지의 사진을 지워요.
// 제출 기록(별)은 지우지 않아요. 관리 화면을 열 때 하루 한 번만 확인해요(settings hw_photo_cleanup = 마지막 확인 날짜).
const prevMonth = (c: string) => { const [y, m] = c.split("-").map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`; };

export function keepFrom(classCohort: string, firstDay: string | undefined, today: string) {
  // 수업 기수가 이미 개강했으면 그 기수부터 보관, 아직 개강 전(다가오는 기수)이면 그 앞달부터 보관
  return firstDay && today >= firstDay ? classCohort : prevMonth(classCohort);
}

export async function autoCleanupHomeworkPhotos(today = todayKST()) {
  if ((await getSetting("hw_photo_cleanup")) === today) return 0;
  const cohort = await classCohortNow(today);
  const first = (await scheduleDays(cohort, "start-all")).at(0);
  const n = await deletePhotosBefore(keepFrom(cohort, first, today));
  await setSetting("hw_photo_cleanup", today);
  return n;
}
