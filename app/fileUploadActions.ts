"use server";
// 자료실 자료 · LC 음원 직접 올리기 (SQL 116, 2026-12-16 Vella: 드라이브 링크 대신 사이트 비공개 보관함 — 외부인은 절대 볼 수 없게)
// ① startUpload: 관리자 확인 → 보관함에 바로 올릴 1회용 주소 ② 브라우저가 파일을 보관함으로 직접 올림(서버를 거치지 않아 큰 파일도 돼요) ③ finishUpload: 올라간 파일을 확인하고 목록에 등록
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/auth";
import { addClassFile, createAudioFile, createSpecialMaterialFile, getSpecialLecture, fileUploadUrl, listAudios, listClassFiles, removeStoredFiles, storedFileSize } from "@/lib/db";
import { isAudioBook } from "@/lib/audio";
import { cleanMaterialTitle } from "@/lib/materialLink";
import { fileTarget } from "@/lib/classFiles";
import { extOf, uploadOk, uploadPath, uploadPathOk, UPLOAD_EXTS } from "@/lib/uploadRules";

type Kind = "files" | "audio" | "special";
const kindOk = (k: string): k is Kind => k === "files" || k === "audio" || k === "special";
// 가운데 칸: 자료·음원은 기수, 특강 자료(special)는 특강 id
const cohortOk = (c: string, kind?: string) => (kind === "special" ? /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(c) : /^\d{4}-(0[1-9]|1[0-2])$/.test(c));

export async function startUpload(kind: string, cohort: string, fileName: string, size: number): Promise<{ url: string; path: string } | { error: string }> {
  if (!(await isAdmin())) return { error: "관리자 로그인이 필요해요." };
  if (!kindOk(kind) || !cohortOk(cohort, kind)) return { error: "수강 월을 다시 골라 주세요." };
  if (kind === "special" && !(await getSpecialLecture(cohort))) return { error: "특강을 찾을 수 없어요." };
  if (!uploadOk(fileName, Number(size))) return { error: `올릴 수 있는 파일은 ${UPLOAD_EXTS.join(" · ")} (하나에 200MB까지)예요.` };
  const path = uploadPath(kind, cohort, extOf(fileName), randomUUID());
  const url = await fileUploadUrl(path).catch(() => null);
  if (!url) return { error: "올릴 준비를 하지 못했어요. 잠시 후 다시 눌러 주세요." };
  return { url, path };
}

export async function finishUpload(input: { kind: string; cohort: string; path: string; title: string; fileName: string; book?: string; course?: string }): Promise<{ ok: string } | { error: string }> {
  if (!(await isAdmin())) return { error: "관리자 로그인이 필요해요." };
  const { kind, cohort, path } = input;
  if (!kindOk(kind) || !cohortOk(cohort, kind) || !uploadPathOk(kind, cohort, path)) return { error: "파일을 다시 올려 주세요." };
  const size = await storedFileSize(path);
  const fail = async (error: string) => { await removeStoredFiles([path]).catch(() => {}); return { error }; };
  if (size <= 0) return { error: "파일이 올라가지 않았어요. 다시 올려 주세요." };
  const title = cleanMaterialTitle(String(input.title ?? ""));
  if (!title) return fail("제목을 입력해 주세요.");
  const file_name = String(input.fileName ?? "").slice(-120);
  if (!uploadOk(file_name, size)) return fail("올릴 수 없는 파일이에요.");
  if (kind === "special") {
    // 특강 자료 (2026-12-17 Vella: 드라이브 링크 대신 pdf를 바로) — 신청자만 /special/material/[id]에서 5분짜리 주소로 받아요
    if (!(await getSpecialLecture(cohort))) return fail("특강을 찾을 수 없어요.");
    await createSpecialMaterialFile(cohort, title, path);
    revalidatePath("/admin/special");
    revalidatePath("/special");
    return { ok: `'${title}'을(를) 올렸어요.` };
  }
  if (kind === "audio") {
    const book = String(input.book ?? "");
    if (!isAudioBook(book)) return fail("LC 교재를 다시 골라 주세요.");
    const same = (await listAudios(cohort)).filter((a) => a.book === book);
    await createAudioFile({ cohort, book, title, storage_path: path, file_name, size_bytes: size, sort_order: same.reduce((m, a) => Math.max(m, a.sort_order), 0) + 1 });
  } else {
    const same = await listClassFiles([cohort]);
    await addClassFile({ cohort, course: fileTarget(String(input.course ?? "")), title, link_url: "", storage_path: path, file_name, size_bytes: size, sort_order: same.reduce((m, f) => Math.max(m, f.sort_order), 0) + 1 });
  }
  revalidatePath("/admin/audio");
  revalidatePath("/class/files");
  revalidatePath("/class");
  return { ok: `'${title}'을(를) 올렸어요.` };
}
