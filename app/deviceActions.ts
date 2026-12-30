"use server";

import { randomUUID } from "crypto";
import { cookies, headers } from "next/headers";
import { isAdmin, isViewOnly } from "@/lib/auth";
import { activeStudentApps } from "@/lib/student";
import { numberForGroup } from "@/lib/mockScores";
import { listDevices, revokeDevices, saveDevice } from "@/lib/db";
import { DEVICE_CHECK, DEVICE_COOKIE, DEVICE_MAX, countDevices, deviceOs, deviceVia, devicesToLogout } from "@/lib/devices";
import { safe } from "@/lib/safe";

const okId = (v: string | undefined) => (v && /^[0-9a-f-]{36}$/.test(v) ? v : null);
async function myNo() {
  if ((await isViewOnly()) || (await isAdmin())) return null;
  return numberForGroup((await activeStudentApps()).apps);
}

// 이 기기를 학생 계정의 기기로 적고, 3대째면 알려 줘요 (components/DeviceTouch). 기기 이름표는 임의 번호라 개인 정보가 없어요.
export async function touchDevice(app: boolean): Promise<{ over: string | null }> {
  const no = await myNo();
  if (!no) return { over: null };
  const jar = await cookies();
  const id = okId(jar.get(DEVICE_COOKIE)?.value) ?? randomUUID();
  jar.set(DEVICE_COOKIE, id, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
  jar.delete(DEVICE_CHECK);
  const ua = (await headers()).get("user-agent") ?? "";
  return safe("device.touch", async () => {
    await saveDevice({ student_no: no, device_id: id, os: deviceOs(ua), via: deviceVia(ua, app === true) });
    const { count, label } = countDevices(await listDevices([no]), Date.now());
    return { over: count > DEVICE_MAX ? label : null };
  }, { over: null });
}

// [다른 기기 로그아웃하고 여기서 보기]: 가장 오래 안 쓴 기기부터 로그아웃해서 이 기기까지 2대만 남겨요
export async function logoutOtherDevices(): Promise<boolean> {
  const no = await myNo();
  const id = okId((await cookies()).get(DEVICE_COOKIE)?.value);
  if (!no || !id) return false;
  return safe("device.logout", async () => { await revokeDevices(no, devicesToLogout(await listDevices([no]), id, Date.now())); return true; }, false);
}
