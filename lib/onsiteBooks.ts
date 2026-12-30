import "server-only";
import { listAttendance, listCohortApplications, updateApplications } from "./db";
import { isDeskPickup } from "./config";
import { classCohortNow } from "./classCohort";

export const BOOK_CONFIRM_FROM = "2027-01";
// (2026-12 수업까지) 현장 학생은 첫 수업 날 강의실에서 교재를 받아요 → 출석한 현장 학생은 '교재 수령 완료'로 자동 표시 (2026-12-02 Vella: "출석한 현장 학생들은 교재를 수령했어").
// 납부 완료(paid)인 현장 학생 중 수업 기수에 출석 기록이 있는 학생만 shipped(수령 완료)로 바꿔요. 관리 화면을 열 때 실행돼요.
// 데스크에서 미리 받는 현장 학생은 빼요(출석해도 데스크 교재를 받았는지는 몰라요 → 학생 [교재 받았어요] 또는 [불라방] 탭 [수령 완료]).
// 출석하지 않고 교재만 받아 간 학생은 지금처럼 [현장 명단]에서 직접 수령 완료로 바꿔요.
export async function markOnsiteBooksReceived(): Promise<number> {
  const cohort = await classCohortNow();
  if (cohort >= BOOK_CONFIRM_FROM) return 0; // 1월부터는 학생이 QR 화면에서 [받았어요]를 눌러요 (2026-12-30 Vella)
  const waiting = (await listCohortApplications(cohort)).filter((a) => a.kind === "onsite" && a.status === "paid" && !isDeskPickup(a));
  if (waiting.length === 0) return 0;
  const came = new Set((await listAttendance(waiting.map((a) => a.id))).map((x) => x.app_id));
  const ids = waiting.filter((a) => came.has(a.id)).map((a) => a.id);
  if (ids.length > 0) await updateApplications(ids, { status: "shipped" });
  return ids.length;
}
