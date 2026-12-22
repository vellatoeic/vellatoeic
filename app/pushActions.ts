"use server";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { isAdmin, isViewOnly } from "@/lib/auth";
import { deletePushSubs, getPushSub, listApplications, savePushSub } from "@/lib/db";
import { myProfileState } from "@/lib/profileServer";
import { pushTo } from "@/lib/push";
import { audienceLabel, audienceNos, PUSH_BODY_MAX, PUSH_TITLE_MAX, safePushLink, type Audience } from "@/lib/pushTargets";

// 알림 주소는 브라우저 회사의 알림 서버만 받아요 (서버가 아무 주소로나 요청을 보내지 않게)
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /\.push\.apple\.com$/, /\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/, /^android\.googleapis\.com$/];
type SubInput = { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
function cleanSub(sub: SubInput) {
  const endpoint = typeof sub?.endpoint === "string" ? sub.endpoint : "";
  const p256dh = typeof sub?.keys?.p256dh === "string" ? sub.keys.p256dh : "";
  const auth = typeof sub?.keys?.auth === "string" ? sub.keys.auth : "";
  if (endpoint.length > 1000 || p256dh.length > 200 || auth.length > 100 || !p256dh || !auth) return null;
  try { const u = new URL(endpoint); if (u.protocol !== "https:" || !PUSH_HOSTS.some((h) => h.test(u.hostname))) return null; } catch { return null; }
  return { endpoint, p256dh, auth };
}

// 알림 켜기: 학생은 내 개인번호로, 쌤은 관리자 기기로 저장
export async function subscribePush(sub: SubInput, asAdmin: boolean): Promise<{ ok?: true; error?: string }> {
  const s = cleanSub(sub);
  if (!s) return { error: "이 브라우저의 알림 주소를 확인하지 못했어요." };
  const ua = ((await headers()).get("user-agent") ?? "").slice(0, 200) || null;
  if (asAdmin) {
    if (!(await isAdmin())) return { error: "관리자 로그인이 필요해요." };
    await savePushSub({ ...s, ua }, { admin: true });
    return { ok: true };
  }
  if (await isViewOnly()) return { error: "학생 화면 보기 중에는 켤 수 없어요." };
  const me = await myProfileState();
  if (!me) return { error: "로그인이 필요해요." };
  if (!me.no) return { error: "개인번호를 아직 만들지 못했어요. 잠시 뒤 다시 눌러 주세요." };
  await savePushSub({ ...s, ua }, { student_no: me.no });
  return { ok: true };
}

// 이 기기가 내 알림으로 저장돼 있는지
export async function pushStatus(endpoint: string, asAdmin: boolean): Promise<boolean> {
  const row = typeof endpoint === "string" ? await getPushSub(endpoint) : null;
  if (!row) return false;
  if (asAdmin) return row.is_admin && (await isAdmin());
  const me = await myProfileState();
  return !!me?.no && row.student_no === me.no;
}

// 알림 끄기: 내 것으로 저장된 기기만 지워요
export async function unsubscribePush(endpoint: string, asAdmin: boolean): Promise<{ ok?: true }> {
  if (await pushStatus(endpoint, asAdmin)) await deletePushSubs([endpoint]);
  return { ok: true };
}

export type PushFormState = { ok?: string; error?: string };
const list = (fd: FormData, k: string, allow: string[]) => fd.getAll(k).map(String).filter((v) => allow.includes(v));

// 쌤이 직접 보내는 알림 (관리자만): 전체 · 반 · 특정 학생
export async function sendManualPush(_: PushFormState, fd: FormData): Promise<PushFormState> {
  if (!(await isAdmin())) return { error: "관리자 로그인이 필요해요." };
  const title = String(fd.get("title") ?? "").trim().slice(0, PUSH_TITLE_MAX);
  const body = String(fd.get("body") ?? "").trim().slice(0, PUSH_BODY_MAX);
  const cohort = String(fd.get("cohort") ?? "");
  if (!title) return { error: "제목을 적어 주세요." };
  if (!/^\d{4}-\d{2}$/.test(cohort)) return { error: "수강 월을 골라 주세요." };
  const scope = String(fd.get("scope") ?? "");
  if (scope !== "all" && scope !== "class" && scope !== "students") return { error: "누구에게 보낼지 골라 주세요." };
  const aud: Audience = {
    scope,
    courses: list(fd, "course", ["start", "solve", "intensive"]),
    slots: list(fd, "slot", ["am", "af", "pm"]),
    kinds: list(fd, "kind", ["onsite", "online"]),
    nos: fd.getAll("no").map(String).filter((v) => /^\d{6}$/.test(v)),
  };
  if (scope === "students" && aud.nos!.length === 0) return { error: "학생을 한 명 이상 골라 주세요." };
  if (scope === "class" && !aud.courses!.length && !aud.slots!.length && !aud.kinds!.length) return { error: "반 · 시간 · 수강 형태 중 하나는 골라 주세요. (모두에게 보내려면 '전체')" };
  const apps = (await listApplications()).filter((a) => a.cohort === cohort);
  const nos = audienceNos(apps, aud);
  if (nos.length === 0) return { error: "대상 학생이 없어요." };
  const r = await pushTo({ nos }, { title, body, url: safePushLink(String(fd.get("url") ?? "")) }, { kind: "manual", target: `${Number(cohort.slice(5))}월 ${audienceLabel(aud)}` });
  revalidatePath("/admin/push");
  if (r.reach === 0) return { error: `대상 ${nos.length}명 중 알림을 켠 학생이 아직 없어요.` };
  return { ok: `대상 ${nos.length}명 중 알림을 켠 ${r.reach}명에게 보냈어요 (기기 ${r.ok}/${r.devices}대 성공).` };
}

// 내 기기로 시험 알림 (관리자)
export async function sendTestPush(): Promise<void> {
  if (!(await isAdmin())) return;
  await pushTo({ admins: true }, { title: "벨라토익 알림 시험", body: "이 알림이 보이면 쌤 기기 알림이 켜진 거예요.", url: "/admin/push" }, { kind: "test", target: "쌤 기기" });
  revalidatePath("/admin/push");
}
