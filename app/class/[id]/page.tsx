import Link from "next/link";
import { redirect } from "next/navigation";
import { COURSES, PARTS, cohortLabel, todayKST } from "@/lib/config";
import { getLecture, listReplayPasses } from "@/lib/db";
import { canReplay } from "@/lib/replay";
import { activeStudentApps } from "@/lib/student";
import { canOpenLecture } from "@/lib/access";
import { viewInfo } from "@/lib/viewWindowServer";
import { canViewNow, isOpened } from "@/lib/viewWindow";

import { classDaysOf } from "@/lib/classCalendar";
export const dynamic = "force-dynamic";
export const metadata = { title: "강의 · vella_toeic", robots: { index: false } };

export default async function Watch({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [{ apps }, lecture] = await Promise.all([activeStudentApps(), getLecture(id)]);

  // 로그인 안 했거나, 이 강의를 볼 권한이 없으면 강의실로 (주소를 직접 입력해도 같아요)
  // 격일반은 자기 회차(자기 반 수업일) 강의만 열려요
  const days = new Map(await Promise.all(apps.map(async (a) => [a.id, await classDaysOf(a)] as const)));
  const today = todayKST();
  // 지난달 다시보기 수강권(SQL 140)이 있으면 그 달 그 반 강의는 끝나는 날까지 열려요 (원래 열람 기간·격일반 회차와 상관없이)
  const byPass = !!lecture && apps.length > 0 && canReplay(await listReplayPasses({ appIds: apps.map((a) => a.id) }), apps, lecture, today);
  if (!lecture || (!byPass && !canOpenLecture(apps, lecture, days))) redirect("/class");
  // 개강일 오전 9시 전이면 강의실로 (예비수강생 · 강의실 맨 위에 여는 시각 안내)
  // 열람 기간(다음 달 개강 전날)이 지났으면 강의실로 보내 안내해요
  const info = await viewInfo(apps);
  const normal = canOpenLecture(apps.filter((a) => isOpened(info.get(a.id)?.openAt) && canViewNow(info.get(a.id), today)), lecture, days);
  if (!byPass) {
    if (!canOpenLecture(apps.filter((a) => isOpened(info.get(a.id)?.openAt)), lecture, days)) redirect("/class");
    if (!normal) redirect("/class?expired=1");
  }
  const back = normal ? { href: "/class", label: "← 강의실로" } : { href: "/class/replay", label: "← 지난달 다시보기로" };

  return (
    <div className="stagger space-y-5 pt-8">
      <Link href={back.href} className="text-sm text-sky-deep underline">{back.label}</Link>
      <div>
        <p className="text-sm text-slate-500">
          {cohortLabel(lecture.cohort)} · {COURSES[lecture.course].label} {PARTS[lecture.part]}
        </p>
        <h1 className="font-jua mt-1 text-3xl text-sky-ink">{lecture.title}</h1>
      </div>
      <div className="overflow-hidden rounded-3xl bg-black shadow-[0_4px_24px_rgba(43,143,199,0.15)]">
        <iframe
          className="aspect-video w-full"
          src={`https://www.youtube-nocookie.com/embed/${lecture.youtube_id}?rel=0&modestbranding=1`}
          title={lecture.title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      </div>
    </div>
  );
}
