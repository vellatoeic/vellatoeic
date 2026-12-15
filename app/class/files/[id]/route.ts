import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { activeStudentApps } from "@/lib/student";
import { getClassFile } from "@/lib/db";
import { canSeeFile } from "@/lib/classFiles";
import { cohortWindows } from "@/lib/viewWindowServer";
import { todayKST } from "@/lib/config";

export const dynamic = "force-dynamic";

// 자료실 자료 열기: 그 달 납부 완료 수강생(강의실이 열려 있는 동안)만 구글 드라이브 링크로 보내요. 아니면 자료실 안내로.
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
  return NextResponse.redirect(file.link_url);
}
