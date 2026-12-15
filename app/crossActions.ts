"use server";

import { revalidatePath } from "next/cache";
import { isAdmin, isViewOnly } from "@/lib/auth";
import { activeStudentApps } from "@/lib/student";
import { deleteCross, getSetting, listCohortApplications, listCross, saveCross, setSetting } from "@/lib/db";
import { classDaysOf } from "@/lib/classCalendar";
import { TIME_SLOTS, isTimeSlot, todayKST } from "@/lib/config";
import { CROSS_CAPACITY_KEY, capacityOf, checkCross, crossEligible, hasSeat, seated, rowsFor, type CrossApp } from "@/lib/cross";

export type CrossState = { ok?: string; error?: string };

// 그 기수 현장 학생의 수업일 (격일반은 자기 수업일만 자리를 차지해요)
async function daysMap(apps: CrossApp[]) {
  const key = (a: CrossApp) => `${a.course}:${a.track}`;
  const sets = new Map<string, Set<string>>();
  for (const a of apps) if (!sets.has(key(a))) sets.set(key(a), new Set(await classDaysOf(a)));
  return (a: CrossApp) => sets.get(key(a));
}

// 교차수강 신청: 자리가 있으면 바로 확정 (선착순). 넣은 뒤 다시 세어 정원을 넘었으면 되돌려요.
export async function applyCross(_: CrossState, fd: FormData): Promise<CrossState> {
  if (await isViewOnly()) return { error: "보기 전용 화면에서는 신청할 수 없어요." };
  const appId = String(fd.get("app") ?? ""), day = String(fd.get("day") ?? ""), slot = String(fd.get("slot") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !isTimeSlot(slot)) return { error: "날짜와 시간대를 다시 골라 주세요." };
  const me = (await activeStudentApps()).apps.find((a) => a.id === appId);
  const check = checkCross(me, day, slot, me ? await classDaysOf(me) : [], todayKST());
  if (!check.ok) return { error: check.error };
  const apps = (await listCohortApplications(me!.cohort)).filter(crossEligible);
  const daysOf = await daysMap(apps);
  const capacity = capacityOf(await getSetting(CROSS_CAPACITY_KEY));
  const before = (await listCross(me!.cohort, day)).filter((m) => m.day === day);
  if (!hasSeat(me!, day, slot, apps, daysOf, before, capacity)) return { error: `${TIME_SLOTS[slot]} 자리가 다 찼어요. 다른 시간대나 날짜를 골라 주세요.` };
  const prev = before.find((m) => m.app_id === me!.id);
  await saveCross({ app_id: me!.id, cohort: me!.cohort, day, slot });
  // 동시에 신청이 몰렸을 때: 다시 세어 내가 듣는 칸이 정원을 넘었으면 되돌려요
  const after = (await listCross(me!.cohort, day)).filter((m) => m.day === day);
  const now = seated(day, me!.cohort, apps, daysOf, after);
  if (rowsFor(me!, slot).some((r) => (now.get(r.id) ?? 0) > capacity)) {
    if (prev) await saveCross({ app_id: me!.id, cohort: me!.cohort, day, slot: prev.slot }); else await deleteCross(me!.id, day);
    return { error: `${TIME_SLOTS[slot]} 자리가 방금 다 찼어요. 다른 시간대나 날짜를 골라 주세요.` };
  }
  revalidatePath("/class/cross");
  revalidatePath("/admin/cross");
  return { ok: `${Number(day.slice(5, 7))}/${Number(day.slice(8, 10))} ${TIME_SLOTS[slot]} 교차수강이 확정됐어요.` };
}

// 취소도 수업 전날까지
export async function cancelCross(fd: FormData) {
  if (await isViewOnly()) return;
  const appId = String(fd.get("app") ?? ""), day = String(fd.get("day") ?? "");
  const me = (await activeStudentApps()).apps.find((a) => a.id === appId);
  if (!me || !/^\d{4}-\d{2}-\d{2}$/.test(day) || day <= todayKST()) return;
  await deleteCross(me.id, day);
  revalidatePath("/class/cross");
  revalidatePath("/admin/cross");
}

// 관리자: 강의실 정원 저장 · 신청 빼기
export async function saveCrossCapacity(fd: FormData) {
  if (!(await isAdmin())) return;
  const n = Number(fd.get("capacity"));
  if (Number.isInteger(n) && n > 0 && n <= 500) await setSetting(CROSS_CAPACITY_KEY, String(n));
  revalidatePath("/admin/cross");
}
export async function adminRemoveCross(fd: FormData) {
  if (!(await isAdmin())) return;
  const appId = String(fd.get("app") ?? ""), day = String(fd.get("day") ?? "");
  if (/^\d{4}-\d{2}-\d{2}$/.test(day)) await deleteCross(appId, day);
  revalidatePath("/admin/cross");
  revalidatePath("/class/cross");
}
