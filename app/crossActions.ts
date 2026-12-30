"use server";

import { revalidatePath } from "next/cache";
import { isAdmin, isViewOnly } from "@/lib/auth";
import { activeStudentApps } from "@/lib/student";
import { deleteCross, getSetting, listAttendance, listMyCross, listCohortApplications, listCross, saveCross, setSetting } from "@/lib/db";
import { classDaysOf } from "@/lib/classCalendar";
import { TIME_SLOTS, isTimeSlot, todayKST } from "@/lib/config";
import { NO_SHOW_MAX, dayRanges } from "@/lib/dayRanges";
import { CROSS_CAPACITY_KEY, capacityOf, checkCross, crossDays, crossEligible, hasSeat, noShows, seated, rowsFor, type CrossApp } from "@/lib/cross";

export type CrossState = { ok?: string; error?: string };

// 그 기수 현장 학생의 수업일 (격일반은 자기 수업일만 자리를 차지해요)
async function daysMap(apps: CrossApp[]) {
  const key = (a: CrossApp) => `${a.course}:${a.track}`;
  const sets = new Map<string, Set<string>>();
  for (const a of apps) if (!sets.has(key(a))) sets.set(key(a), new Set(await classDaysOf(a)));
  return (a: CrossApp) => sets.get(key(a));
}

// 교차수강 신청: 고른 날짜(여러 날 가능)마다 자리가 있으면 바로 확정 (선착순). 넣은 뒤 다시 세어 정원을 넘었으면 그날은 되돌려요.
// slot이 'home'이면 원래 시간으로 되돌리기(취소). 신청도 취소도 수업 전날까지.
export async function applyCross(_: CrossState, fd: FormData): Promise<CrossState> {
  if (await isViewOnly()) return { error: "보기 전용 화면에서는 신청할 수 없어요." };
  const appId = String(fd.get("app") ?? ""), slot = String(fd.get("slot") ?? "");
  const days = [...new Set(fd.getAll("day").map(String))].filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort().slice(0, 31);
  if (days.length === 0 || (slot !== "home" && !isTimeSlot(slot))) return { error: "날짜와 시간대를 다시 골라 주세요." };
  const me = (await activeStudentApps()).apps.find((a) => a.id === appId);
  const today = todayKST();
  const finish = () => { revalidatePath("/class/cross"); revalidatePath("/admin/cross"); revalidatePath("/class"); };
  if (slot === "home") {
    const back = days.filter((d) => (me?.kind === "online" ? d >= today : d > today));
    if (!me || back.length === 0) return { error: me?.kind === "online" ? "지난 수업은 바꿀 수 없어요." : "수업 전날까지만 바꿀 수 있어요." };
    for (const d of back) await deleteCross(me.id, d);
    finish();
    return { ok: `${dayRanges(back)} 원래 시간으로 되돌렸어요.` };
  }
  if (!isTimeSlot(slot)) return { error: "시간대를 다시 골라 주세요." };
  const classDays = me ? await classDaysOf(me) : [];
  for (const d of days) { const check = checkCross(me, d, slot, classDays, today); if (!check.ok) return { error: check.error }; }
  // 불라방: 좌석이 없어서 바로 확정 → 그날 그 시간 라이브가 열려요
  if (me!.kind === "online") {
    for (const day of days) await saveCross({ app_id: me!.id, cohort: me!.cohort, day, slot });
    finish();
    return { ok: `${dayRanges(days)} ${TIME_SLOTS[slot]} 불라방 신청이 확정됐어요.` };
  }
  const missed = noShows(me!, await listMyCross([me!.id]), new Set((await listAttendance([me!.id])).map((x) => x.day)), classDays, today);
  if (missed.length >= NO_SHOW_MAX) return { error: "신청하고 오지 않은 날이 2번이라 이번 달 현장 교차수강은 신청할 수 없어요." };
  const apps = (await listCohortApplications(me!.cohort)).filter(crossEligible);
  const daysOf = await daysMap(apps);
  const capacity = capacityOf(await getSetting(CROSS_CAPACITY_KEY));
  const moves = await listCross(me!.cohort, days[0]);
  const done: string[] = [], full: string[] = [];
  for (const day of days) {
    const before = moves.filter((m) => m.day === day);
    if (!hasSeat(me!, day, slot, apps, daysOf, before, capacity)) { full.push(day); continue; }
    const prev = before.find((m) => m.app_id === me!.id);
    await saveCross({ app_id: me!.id, cohort: me!.cohort, day, slot });
    // 동시에 신청이 몰렸을 때: 다시 세어 내가 듣는 칸이 정원을 넘었으면 되돌려요
    const after = (await listCross(me!.cohort, day)).filter((m) => m.day === day);
    const now = seated(day, me!.cohort, apps, daysOf, after);
    if (rowsFor(me!, slot).some((r) => (now.get(r.id) ?? 0) > capacity)) {
      if (prev) await saveCross({ app_id: me!.id, cohort: me!.cohort, day, slot: prev.slot }); else await deleteCross(me!.id, day);
      full.push(day);
    } else done.push(day);
  }
  finish();
  return {
    ok: done.length ? `${dayRanges(done)} ${TIME_SLOTS[slot]} 좌석이 확정됐어요.` : undefined,
    error: full.length ? `${dayRanges(full)} ${TIME_SLOTS[slot]}은 자리가 다 찼어요. 다른 시간대나 날짜를 골라 주세요.` : undefined,
  };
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
