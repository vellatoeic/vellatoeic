import Link from "next/link";
import { redirect } from "next/navigation";
import { COURSES, PARTS, TIME_SLOTS, cohortLabel, todayKST } from "@/lib/config";
import { getSetting, listLectures } from "@/lib/db";
import { activeStudentApps } from "@/lib/student";
import { lectureDay } from "@/lib/access";
import { scheduleDays } from "@/lib/classCalendar";
import { passCovers } from "@/lib/replay";
import { replayState } from "@/lib/replayServer";
import { cohortUntil } from "@/lib/viewWindowServer";
import { dayLabelKo } from "@/lib/viewWindow";
import type { ScheduleClass } from "@/lib/schedule";
import Icon from "@/components/Icon";
import ClassTabs from "../ClassTabs";

export const dynamic = "force-dynamic";
export const metadata = { title: "지난달 다시보기 · vella_toeic", robots: { index: false } };

// 지난달 다시보기 (2026-12-24 Vella): 수강권이 있으면 그 달 그 반 강의를 날짜별로, 없으면 구매 안내(Vella쌤에게 연락)
export default async function Replay() {
  const { loggedIn, apps } = await activeStudentApps();
  if (!loggedIn || apps.length === 0) redirect("/class");
  const today = todayKST();
  const { passes, teaser } = await replayState(apps, today);
  const kakao = (await getSetting("kakao_channel_url")) || "";

  const boards = await Promise.all(passes.sort((a, b) => b.cohort.localeCompare(a.cohort) || a.course.localeCompare(b.course)).map(async (p) => {
    const app = apps.find((a) => a.id === p.app_id);
    const lectures = (await listLectures(p.cohort)).filter((l) => passCovers(p, app, l, today));
    const order = await scheduleDays(p.cohort, `${p.course}-all` as ScheduleClass);
    const days = [...new Set(lectures.map(lectureDay))].sort();
    return { p, days: days.map((d) => ({ d, no: order.indexOf(d) + 1, list: lectures.filter((l) => lectureDay(l) === d).sort((x, y) => (x.slot ?? "").localeCompare(y.slot ?? "") || y.part.localeCompare(x.part)) })) };
  }));
  const teaserUntil = teaser ? await cohortUntil(teaser) : "";
  const teaserOpen = !!teaser && today <= teaserUntil; // 아직 원래 열람 기간(다음 달 개강 전날) 안

  return (
    <div className="stagger mx-auto max-w-[680px] space-y-5 pt-8">
      <div>
        <p className="text-slate-500">{apps[0].name}님의</p>
        <h1 className="font-jua text-4xl text-sky-ink">지난달 다시보기</h1>
      </div>
      <ClassTabs active="replay" />

      {boards.map(({ p, days }) => (
        <section key={p.id} className="card space-y-3 !p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-jua text-xl text-sky-ink">{cohortLabel(p.cohort)} {COURSES[p.course].label} 다시보기</h2>
            <span className="rounded-full bg-sky-soft px-3 py-1 text-xs font-bold text-sky-deep">{dayLabelKo(p.until)}까지</span>
          </div>
          {days.length === 0 ? <p className="text-sm text-slate-400">아직 올라온 강의가 없어요.</p> : (
            <ul className="divide-y divide-sky-soft">
              {days.map(({ d, no, list }) => (
                <li key={d} className="grid grid-cols-[5.5rem_1fr] items-start gap-2 py-2">
                  <span className="pt-1 text-sm"><b className="text-sky-ink">{no > 0 ? `DAY ${no}` : ""}</b><span className="block text-xs text-slate-400">{dayLabelKo(d)}</span></span>
                  <span className="flex flex-wrap gap-1.5">
                    {list.map((l) => (
                      <Link key={l.id} href={`/class/${l.id}`} className="rounded-full bg-sky-soft px-3 py-1.5 text-sm font-bold text-sky-ink hover:bg-sky-main">
                        {PARTS[l.part]} 강의{l.slot ? <span className="ml-1 text-xs font-normal text-slate-500">{TIME_SLOTS[l.slot]}</span> : null}
                      </Link>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}

      {teaser && (
        <section className="card space-y-3 !p-5 text-center">
          <Icon name="live" size={44} className="mx-auto" />
          <h2 className="font-jua text-2xl text-sky-ink">{cohortLabel(teaser)} 강의 다시보기</h2>
          <p className="leading-relaxed text-slate-600">
            {teaserOpen
              ? <>{cohortLabel(teaser)} 강의는 <b className="text-sky-ink">{dayLabelKo(teaserUntil)}</b>까지 강의실에서 볼 수 있어요.<br />그 뒤에도 계속 보려면 <b className="text-sky-ink">지난달 다시보기 수강권</b>이 필요해요.</>
              : <>지난달 강의는 <b className="text-sky-ink">지난달 다시보기 수강권</b>을 구매해야 볼 수 있어요.</>}
          </p>
          <p className="rounded-2xl bg-[#fff8dc] px-4 py-3 text-sm font-bold text-[#7a5a00]">수강권이 필요하면 Vella쌤에게 연락 주세요!</p>
          {kakao && <a href={kakao} target="_blank" rel="noreferrer" className="btn block w-full">Vella쌤에게 카톡으로 문의하기</a>}
          <p className="text-xs text-slate-400">주 4일반을 한 달 모두 들은 학생(주 2일반은 두 달)이 신청할 수 있어요.</p>
        </section>
      )}

      {boards.length === 0 && !teaser && (
        <section className="card space-y-2 !p-5 text-center">
          <p className="font-jua text-xl text-sky-ink">다시 볼 수 있는 지난달 강의가 없어요</p>
          <p className="text-sm text-slate-500">지난달 다시보기 수강권이 필요하면 Vella쌤에게 연락 주세요.</p>
          {kakao && <a href={kakao} target="_blank" rel="noreferrer" className="btn-ghost block w-full">Vella쌤에게 카톡으로 문의하기</a>}
        </section>
      )}
    </div>
  );
}
