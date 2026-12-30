"use server";

import { randomUUID } from "crypto";
import { cookies, headers } from "next/headers";
import { isAdmin, isViewOnly } from "@/lib/auth";
import { activeStudentApps } from "@/lib/student";
import { numberForGroup } from "@/lib/mockScores";
import { saveDevice } from "@/lib/db";
import { deviceOs, deviceVia } from "@/lib/devices";
import { safe } from "@/lib/safe";

// 이 기기를 학생 계정의 기기로 적어 둬요 (하루 한 번 · components/DeviceTouch). 기기 이름표는 임의 번호라 개인 정보가 없어요.
export async function touchDevice(app: boolean) {
  if ((await isViewOnly()) || (await isAdmin())) return;
  const { apps } = await activeStudentApps();
  const no = numberForGroup(apps);
  if (!no) return;
  const jar = await cookies();
  const old = jar.get("vella_device")?.value ?? "";
  const id = /^[0-9a-f-]{36}$/.test(old) ? old : randomUUID();
  jar.set("vella_device", id, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
  const ua = (await headers()).get("user-agent") ?? "";
  await safe("device.save", () => saveDevice({ student_no: no, device_id: id, os: deviceOs(ua), via: deviceVia(ua, app === true) }), undefined);
}
