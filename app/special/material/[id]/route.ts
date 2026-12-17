import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { activeStudentApps } from "@/lib/student";
import { audioDownloadUrl, getSpecialLecture, getSpecialMaterial, getSpecialRegistrationsFor, specialMaterialUrl } from "@/lib/db";
import { downloadName, isSpecialUpload } from "@/lib/uploadRules";
import { todayKST } from "@/lib/config";
import { canSeeSpecialMaterials, replayOpen } from "@/lib/special";

export const dynamic = "force-dynamic";

// 관리자, 그리고 그 특강 신청자(불라방은 특강 전부터 · 확정된 현장은 특강 당일)만 특강 당일까지 받을 수 있어요(특강은 실시간으로만).
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const material = await getSpecialMaterial(id);
  if (!material) return new NextResponse("자료를 찾을 수 없어요.", { status: 404 });

  const event = await getSpecialLecture(material.special_lecture_id);
  const today = todayKST();
  const admin = await isAdmin();
  if (!admin) {
    if (!event) return new NextResponse("자료를 찾을 수 없어요.", { status: 404 });
    const regs = (await getSpecialRegistrationsFor((await activeStudentApps()).apps.map((a) => a.id))).filter((r) => r.special_lecture_id === material.special_lecture_id);
    if (regs.length === 0) return new NextResponse("특강 신청 확인 후 자료를 받을 수 있어요.", { status: 403 });
    // 특강 날이 지났으면 특강 페이지로 보내 안내해요
    if (today > event.event_date && !replayOpen(event, today)) return NextResponse.redirect(new URL("/special?expired=1", _request.url));
    if (!regs.some((r) => canSeeSpecialMaterials(r, event.event_date, today, event.replay_until))) return new NextResponse("특강 신청 확인 후 자료를 받을 수 있어요.", { status: 403 });
  }

  // 직접 올린 파일(2026-12-17): 비공개 보관함의 5분짜리 주소로 (링크를 남에게 줘도 곧 닫혀요 · 캐시 금지)
  if (isSpecialUpload(material.storage_path)) {
    const signed = await audioDownloadUrl(material.storage_path!, downloadName(material.file_name, material.storage_path)).catch(() => null);
    if (!signed) return new NextResponse("자료가 아직 준비되지 않았어요.", { status: 404 });
    return NextResponse.redirect(signed, { headers: { "cache-control": "no-store", "referrer-policy": "no-referrer" } });
  }
  // 예전 방식: 구글 드라이브 공유 링크
  if (material.link_url) return NextResponse.redirect(material.link_url);
  // 예전 방식(보관함 파일): 이사 후에는 파일이 없을 수 있어요
  const url = material.storage_path ? await specialMaterialUrl(material.storage_path, material.file_name).catch(() => null) : null;
  if (!url) return new NextResponse("자료가 아직 준비되지 않았어요.", { status: 404 });
  if (url.startsWith("data:")) {
    const [head, base64] = url.split(",");
    return new NextResponse(Buffer.from(base64, "base64"), {
      headers: {
        "content-type": head.slice(5).replace(";base64", ""),
        "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(material.file_name)}`,
      },
    });
  }
  return NextResponse.redirect(url);
}
