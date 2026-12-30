"use server";

// 녹음 숙제 (SQL 111, 2026-12-16 Vella): 학생이 사이트에서 바로 녹음해 내요 · 1번~4번으로 나눠 · 녹음마다 30초 이상 · 다시 제출 가능 · 코멘트 없음 · 사진 + 녹음 둘 다 내야 별.
// 작은 녹음(3.5MB 이하)은 이 동작으로 바로, 큰 녹음은 보관함에 직접 올린 뒤(startAudioUpload) finishAudioUpload로 기록해요.
import { revalidatePath } from "next/cache";
import { canWatch } from "@/lib/access";
import { getStudentIds, isViewOnly } from "@/lib/auth";
import { classDaysOf } from "@/lib/classCalendar";
import { todayKST } from "@/lib/config";
import { audioFileSize, audioPathOf, audioUploadUrl, getApplications, listHomeworkPosts, removeAudioFile, saveHomeworkAudio } from "@/lib/db";
import { REC_COUNT, REC_MAX_SECS, REC_MIN_SECS, REC_MIN_VOICE, recordingDue } from "@/lib/homeworkFormat";
import { homeworkAssignmentDays, homeworkStampTime } from "@/lib/schedule";

type Res = { error?: string; ok?: true };
// 아이폰은 기기·버전에 따라 audio/mp4 · video/mp4 · audio/x-m4a로 보내요 (모두 m4a로 저장)
const TYPES: Record<string, string> = { "audio/webm": "webm", "video/webm": "webm", "audio/mp4": "m4a", "video/mp4": "m4a", "audio/x-m4a": "m4a", "audio/m4a": "m4a", "audio/ogg": "ogg", "audio/aac": "aac", "audio/mpeg": "mp3", "audio/wav": "wav" };
const extOf = (type: string) => TYPES[type.split(";")[0].trim().toLowerCase()];
const MIN_BYTES = 10 * 1024; // 20초 녹음이 이보다 작을 수는 없어요
const MAX_BYTES = 20 * 1024 * 1024;

// 이 학생이 이 날짜에 녹음 숙제를 낼 수 있는지 확인하고 필요한 값을 돌려줘요
async function check(appId: string, day: string, n: number, secs: number, voice: number) {
  if (!Number.isInteger(n) || n < 1 || n > REC_COUNT) return { error: "다시 시도해 주세요." };
  if (await isViewOnly()) return { error: "보기 전용 화면에서는 낼 수 없어요." };
  const ids = await getStudentIds();
  if (!ids.includes(appId) || !/^\d{4}-\d{2}-\d{2}$/.test(day) || day > todayKST()) return { error: "다시 로그인한 뒤 내 주세요." };
  const [app] = await getApplications([appId]);
  if (!app || !canWatch(app)) return { error: "수강 정보를 확인하지 못했어요." };
  const days = await classDaysOf(app);
  if (!homeworkAssignmentDays(days).includes(day)) return { error: "숙제가 없는 날이에요." };
  const allDays = await classDaysOf({ cohort: app.cohort, course: app.course, track: "all" });
  if (!recordingDue((await listHomeworkPosts(app.cohort)).filter((p) => p.day <= todayKST()), app, day, allDays)) return { error: "이 날은 녹음 숙제가 없어요." };
  if (!(secs >= REC_MIN_SECS)) return { error: `녹음은 ${REC_MIN_SECS}초 이상이어야 해요.` };
  if (secs > REC_MAX_SECS + 30) return { error: "녹음이 너무 길어요. 다시 녹음해 주세요." };
  if (!(voice >= REC_MIN_VOICE)) return { error: "소리가 거의 녹음되지 않았어요. 마이크를 확인하고 다시 녹음해 주세요." };
  return { app, stampTime: homeworkStampTime(day, days) ?? undefined };
}

export async function submitHomeworkAudio(fd: FormData): Promise<Res> {
  const appId = String(fd.get("app_id") ?? ""), day = String(fd.get("day") ?? "");
  const secs = Math.round(Number(fd.get("secs"))), voice = Number(fd.get("voice"));
  const n = Number(fd.get("n"));
  const c = await check(appId, day, n, secs, voice);
  if ("error" in c) return { error: c.error };
  const file = fd.get("audio");
  if (!(file instanceof File)) return { error: "녹음을 받지 못했어요. 다시 내 주세요." };
  const ext = extOf(file.type);
  if (!ext || file.size < MIN_BYTES || file.size > 4 * 1024 * 1024) return { error: "녹음 파일을 확인하지 못했어요. 다시 녹음해 주세요." };
  await saveHomeworkAudio(c.app.id, day, n, audioPathOf(c.app.cohort, c.app.id, day, n, ext), secs, { data: Buffer.from(await file.arrayBuffer()), type: file.type.split(";")[0] }, c.stampTime);
  revalidatePath("/class");
  return { ok: true };
}

// 큰 녹음: 보관함에 바로 올릴 1회용 주소를 받아요
export async function startAudioUpload(appId: string, day: string, n: number, type: string, secs: number, voice: number): Promise<{ error: string } | { url: string; path: string }> {
  const c = await check(appId, day, n, Math.round(secs), voice);
  if ("error" in c) return { error: c.error ?? "다시 시도해 주세요." };
  const ext = extOf(type);
  if (!ext) return { error: "녹음 파일을 확인하지 못했어요. 다시 녹음해 주세요." };
  const path = audioPathOf(c.app.cohort, c.app.id, day, n, ext);
  const url = await audioUploadUrl(path);
  return url ? { url, path } : { error: "녹음이 너무 커서 올리지 못했어요. 조금 짧게 다시 녹음해 주세요." };
}
export async function finishAudioUpload(appId: string, day: string, n: number, path: string, secs: number, voice: number): Promise<Res> {
  const c = await check(appId, day, n, Math.round(secs), voice);
  if ("error" in c) return { error: c.error };
  if (!path.startsWith(`${c.app.cohort}/${c.app.id}/${day}-rec${n}-`) || path.includes("..")) return { error: "다시 시도해 주세요." };
  const size = await audioFileSize(path);
  if (size < MIN_BYTES || size > MAX_BYTES) {
    if (size > 0) await removeAudioFile(path);
    return { error: "녹음 파일을 확인하지 못했어요. 다시 녹음해 주세요." };
  }
  await saveHomeworkAudio(c.app.id, day, n, path, Math.round(secs), undefined, c.stampTime);
  revalidatePath("/class");
  return { ok: true };
}
