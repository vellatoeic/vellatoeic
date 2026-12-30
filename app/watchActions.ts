"use server";

import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/auth";
import { getSetting, setSetting } from "@/lib/db";
import { isTimeSlot } from "@/lib/config";
import { parseWatch, putWatch, WATCH_KEY } from "@/lib/studentWatch";

const read = (fd: FormData) => ({ cohort: String(fd.get("cohort") ?? ""), name: String(fd.get("name") ?? "").replace(/\s+/g, "").slice(0, 20) });
const valid = (x: { cohort: string; name: string }) => /^\d{4}-\d{2}$/.test(x.cohort) && x.name.length > 0;

// 따로 확인할 학생 적기 (같은 달·같은 이름이면 바꿔요)
export async function saveWatch(fd: FormData) {
  if (!(await isAdmin())) return;
  const who = read(fd);
  if (!valid(who)) return;
  const cross = String(fd.get("cross") ?? "");
  const list = parseWatch(await getSetting(WATCH_KEY));
  await setSetting(WATCH_KEY, JSON.stringify(putWatch(list, { ...who, note: String(fd.get("note") ?? "").trim().slice(0, 200), cross: isTimeSlot(cross) ? cross : undefined })));
  revalidatePath("/admin");
}

// 확인 끝: 맨 위 상자에서만 빠져요 (할인·특이사항은 그대로)
export async function doneWatch(fd: FormData) {
  if (!(await isAdmin())) return;
  const who = read(fd);
  if (!valid(who)) return;
  const list = parseWatch(await getSetting(WATCH_KEY));
  const old = list.find((e) => e.cohort === who.cohort && e.name.replace(/\s+/g, "") === who.name);
  await setSetting(WATCH_KEY, JSON.stringify(putWatch(list, { ...(old ?? { ...who, note: "" }), done: true })));
  revalidatePath("/admin");
}
