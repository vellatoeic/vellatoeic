import Link from "next/link";
import { redirect } from "next/navigation";
import { getSetting } from "@/lib/db";
import { activeStudentApps } from "@/lib/student";
import { COURSES, TIME_SLOTS, TRACKS, cohortLabel } from "@/lib/config";
import Icon from "@/components/Icon";
import RetryForm from "./RetryForm";
import { BRAND } from "@/lib/homeContent";

export const dynamic = "force-dynamic";
export const metadata = { title: "수강증 다시 올리기 · vella_toeic", robots: { index: false } };

// 선생님이 '수강증 다시 올려 주세요'라고 요청한 학생(applications.receipt_status = retry)만 쓰는 화면 (2026-12-01)
export default async function ReceiptRetryPage({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const { done } = await searchParams;
  const { apps } = await activeStudentApps();
  if (apps.length === 0) redirect("/login?next=/class");
  const app = apps.find((a) => a.receipt_status === "retry");
  if (!app) {
    return (
      <div className="mx-auto max-w-md space-y-4 pt-10 text-center">
        <p className="font-jua text-2xl text-sky-ink">{done ? "수강증을 다시 받았어요" : "다시 올릴 수강증이 없어요"}</p>
        {done && <p className="text-sm text-slate-600">{done === "auto" ? "수강증이 확인됐어요. 감사합니다!" : "선생님이 확인한 뒤 반영돼요."}</p>}
        <Link href="/class" className="btn inline-flex">강의실로</Link>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-md space-y-4 pt-8">
      <h1 className="flex items-center gap-2 font-jua text-3xl text-sky-ink"><Icon name="clipboard" size={34} />수강증 다시 올리기</h1>
      <p className="rounded-2xl bg-red-50 p-3 text-sm font-bold leading-relaxed text-red-600">안내된 수강증 확인 후 재업로드 해 주세요!<br /><span className="font-normal text-red-500">전에 올린 사진은 YBM 수강증(파란 카드) 화면이 아니었어요.</span></p>
      <RetryForm channel={(await getSetting("kakao_channel_url")) || BRAND.kakaoUrl} appId={app.id} kind={app.kind} menu={await getSetting("receipt_menu")} classText={`${cohortLabel(app.cohort)} ${COURSES[app.course].label} ${TRACKS[app.track]}${app.slot ? ` · ${TIME_SLOTS[app.slot]}` : ""}`} />
    </div>
  );
}
