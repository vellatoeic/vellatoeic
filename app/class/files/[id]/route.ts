import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { activeStudentApps } from "@/lib/student";
import { audioDownloadUrl, getClassFile } from "@/lib/db";
import { canSeeFile } from "@/lib/classFiles";
import { downloadName } from "@/lib/uploadRules";
import { cohortWindows } from "@/lib/viewWindowServer";
import { todayKST } from "@/lib/config";

export const dynamic = "force-dynamic";

// 자료실 자료 열기: 그 달 납부 완료 수강생(강의실이 열려 있는 동안)만 열어요 — 비공개 보관함 파일은 5분짜리 주소로(SQL 116), 예전 드라이브 링크는 그대로. 아니면 자료실 안내로.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const file = await getClassFile((await params).id);
  if (!file) return new NextResponse("자료를 찾을 수 없어요.", { status: 404 });
  let ok = await isAdmin();
  if (!ok) {
    const { apps } = await activeStudentApps();
    const mine = apps.filter((a) => a.cohort === file.cohort);
    ok = mine.length > 0 && canSeeFile(mine, file, await cohortWindows([file.cohort]), todayKST());
  }
  if (!ok) return NextResponse.redirect(new URL("/class/files", request.url));
  const url = file.storage_path ? await audioDownloadUrl(file.storage_path, downloadName(file.title, file.file_name)).catch(() => null) : file.link_url || null;
  if (!url) return new NextResponse("자료를 준비 중이에요. 잠시 후 다시 눌러 주세요.", { status: 404 });
  const res = NextResponse.redirect(url);
  res.headers.set("Cache-Control", "private, no-store");
  res.headers.set("Referrer-Policy", "no-referrer");
  return res;
}
