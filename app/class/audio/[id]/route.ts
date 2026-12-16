import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { activeStudentApps } from "@/lib/student";
import { canDownloadAudio } from "@/lib/access";
import { audioDownloadUrl, getAudio } from "@/lib/db";
import { studentAudioWindow } from "@/lib/audio";
import { todayKST } from "@/lib/config";
import { cohortOpenAt } from "@/lib/viewWindowServer";
import { isOpened } from "@/lib/viewWindow";
import { downloadName } from "@/lib/uploadRules";

export const dynamic = "force-dynamic";
const noStore = (r: NextResponse) => { r.headers.set("Cache-Control", "private, no-store"); r.headers.set("Referrer-Policy", "no-referrer"); return r; };

// 같은 기수·같은 LC 교재·납부 완료 학생이 다운로드 기간 안에 있을 때만 음원 링크로 보내요.
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const audio = await getAudio(id);
  if (!audio) return new NextResponse("음원을 찾을 수 없어요.", { status: 404 });

  let allowed = await isAdmin();
  if (!allowed) {
    const { apps } = await activeStudentApps();
    const candidates = apps.filter((a) => a.cohort === audio.cohort);
    const periods = new Map(await Promise.all(candidates.map(async (a) => [a.id, await studentAudioWindow(a)] as const)));
    // 개강일은 오전 9시부터 (예비수강생은 그 전에 받을 수 없어요)
    allowed = isOpened(await cohortOpenAt(audio.cohort).catch(() => null)) && canDownloadAudio(candidates, audio, (a) => periods.get(a.id) ?? null, todayKST());
  }
  if (!allowed) return new NextResponse("다운로드 기간이 아니거나 받을 수 없는 음원이에요.", { status: 403 });

  // 지금 방식(SQL 116): 비공개 보관함 파일 → 5분짜리 주소 (링크를 남에게 줘도 곧 닫혀요)
  const url = audio.storage_path ? await audioDownloadUrl(audio.storage_path, downloadName(audio.title, audio.file_name ?? "x.zip")).catch(() => null) : null;
  if (url) return noStore(NextResponse.redirect(url));
  // 예전 방식: 구글 드라이브 공유 링크 (파일로 다시 올리기 전까지)
  if (audio.link_url) return noStore(NextResponse.redirect(audio.link_url));
  if (!url) return new NextResponse("음원을 준비 중이에요. 잠시 후 다시 받아 주세요.", { status: 404 });
  return noStore(NextResponse.redirect(url!));
}
