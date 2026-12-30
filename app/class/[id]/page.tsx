import Link from "next/link";
import { redirect } from "next/navigation";
import { COURSES, PARTS, cohortLabel, todayKST } from "@/lib/config";
import { getLecture, listMyCross } from "@/lib/db";
import { crossMonth, slotOpen } from "@/lib/cross";
import { activeStudentApps } from "@/lib/student";
import { canOpenLecture } from "@/lib/access";
import { viewInfo } from "@/lib/viewWindowServer";
import { canViewNow, isOpened } from "@/lib/viewWindow";

import { classDaysOf } from "@/lib/classCalendar";
export const dynamic = "force-dynamic";
export const metadata = { title: "강의 · vella_toeic", robots: { index: false } };

export default async function Watch({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [{ apps: all }, lecture] = await Promise.all([activeStudentApps(), getLecture(id)]);

  // 로그인 안 했거나, 이 강의를 볼 권한이 없으면 강의실로 (주소를 직접 입력해도 같아요)
  // 격일반은 자기 회차(자기 반 수업일) 강의만 열려요
  let apps = all;
  const days = new Map(await Promise.all(apps.map(async (a) => [a.id, await classDaysOf(a)] as const)));
  // 개강일 오전 9시 전이면 강의실로 (예비수강생 · 강의실 맨 위에 여는 시각 안내)
  // 열람 기간(다음 달 개강 전날)이 지났으면 강의실로 보내 안내해요
  const info = await viewInfo(apps);
  const today = todayKST();
  // 방학 달: 다른 시간대 강의는 교차수강을 신청한 그날 라이브만 (녹화본은 등록한 시간대, lib/cross.ts)
  const moves = apps.some((a) => crossMonth(a.cohort)) ? await listMyCross(apps.map((a) => a.id), today) : [];
  apps = apps.filter((a) => lecture && slotOpen(a, lecture, moves, today));
  if (!lecture || !canOpenLecture(apps, lecture, days)) redirect("/class");
  if (!canOpenLecture(apps.filter((a) => isOpened(info.get(a.id)?.openAt)), lecture, days)) redirect("/class");
  if (!canOpenLecture(apps.filter((a) => canViewNow(info.get(a.id), today)), lecture, days)) redirect("/class?expired=1");

  return (
    <div className="stagger space-y-5 pt-8">
      <Link href="/class" className="text-sm text-sky-deep underline">← 강의실로</Link>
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
