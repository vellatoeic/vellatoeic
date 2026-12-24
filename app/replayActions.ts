"use server";

import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/auth";
import { deleteReplayPass, listApplications, saveReplayPasses } from "@/lib/db";
import { REPLAY_FROM, isReplayCourse, replayEligible } from "@/lib/replay";
import { sameStudent } from "@/lib/replayStudents";

export type ReplayState = { ok?: string; error?: string };

// 관리자: 체크한 학생에게 '○월 시작반/문풀반 다시보기 수강권' 넣기 (이미 있으면 끝나는 날만 바뀌어요)
// 대상이 아닌 학생(단과 · 주 2일 한 달만)은 '조건이 아니어도 넣기'를 체크했을 때만 넣어요.
export async function grantReplay(_: ReplayState, fd: FormData): Promise<ReplayState> {
  if (!(await isAdmin())) return { error: "관리자만 할 수 있어요." };
  const cohort = String(fd.get("cohort") ?? ""), course = String(fd.get("course") ?? ""), until = String(fd.get("until") ?? "");
  const ids = fd.getAll("app").map(String);
  const force = fd.get("force") === "1";
  if (!/^\d{4}-\d{2}$/.test(cohort) || cohort < REPLAY_FROM) return { error: "다시 볼 달을 다시 골라 주세요." };
  if (!isReplayCourse(course)) return { error: "시작반 · 문풀반 중 하나를 골라 주세요." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(until)) return { error: "끝나는 날을 골라 주세요." };
  if (ids.length === 0) return { error: "학생을 먼저 체크해 주세요." };
  const all = await listApplications();
  const picked = all.filter((a) => ids.includes(a.id) && a.cohort === cohort);
  const skipped: string[] = [];
  const rows = picked.filter((a) => {
    const ok = force || replayEligible(a, all.filter((b) => sameStudent(a, b))).ok;
    if (!ok) skipped.push(a.name);
    return ok;
  }).map((a) => ({ app_id: a.id, cohort, course, until }));
  await saveReplayPasses(rows);
  revalidatePath("/admin/replay");
  const label = course === "start" ? "시작반" : "문풀반";
  if (rows.length === 0) return { error: `대상이 아닌 학생이라 넣지 않았어요: ${skipped.join(", ")} ('조건이 아니어도 넣기'를 체크하면 넣을 수 있어요)` };
  return { ok: `${rows.length}명에게 ${label} 다시보기 수강권을 넣었어요.${skipped.length ? ` 대상이 아니라 뺀 학생: ${skipped.join(", ")}` : ""}` };
}

export async function removeReplay(fd: FormData) {
  if (!(await isAdmin())) return;
  await deleteReplayPass(String(fd.get("pass") ?? ""));
  revalidatePath("/admin/replay");
}
