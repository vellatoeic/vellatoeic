import Link from "next/link";
import Icon from "@/components/Icon";
import StudentLogin from "@/app/class/StudentLogin";
import { activeStudentApps } from "@/lib/student";
import { getSetting, listAttendance, listMyCross, listCohortApplications, listCross } from "@/lib/db";
import { classDaysOf } from "@/lib/classCalendar";
import { COURSES, TIME_SLOTS, TRACKS, timeRange, todayKST } from "@/lib/config";
import { CROSS_CAPACITY_KEY, capacityOf, crossAllowed, crossDays, crossEligible, crossSlots, hasSeat, noShows, type CrossApp } from "@/lib/cross";
import { dayLabelKo } from "@/lib/viewWindow";
import { safe } from "@/lib/safe";
import StudentTabBar from "@/components/StudentTabBar";
import CrossForm, { type CrossDay } from "./CrossForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "교차수강 신청 · vella_toeic", robots: { index: false } };

// 교차수강 신청 (2026-12-16 Vella): 방학 달에는 좌석이 모자라 현장 학생이 다른 시간대로 올 때 하루씩 미리 신청해요.
// 2026-12-30 Vella: 불라방 학생도 신청해요(좌석 없이 · 당일 가능). 신청한 날 그 시간 라이브가 열리고, 녹화본은 등록한 시간대만(lib/cross.ts slotOpen).
// 현장: 전날까지 · 자리 있으면 바로 확정 · 남은 자리 수는 보여주지 않아요(자리 없음만). 규칙 lib/cross.ts.
export default async function CrossPage() {
  const { loggedIn, apps } = await activeStudentApps();
  if (!loggedIn) return <StudentLogin next="/class/cross" note="강의실과 같은 이름·비밀번호로 들어와요." socialNote="강의실과 같은 구글·카카오 계정으로 들어와요." />;
  const today = todayKST();
  const shell = (body: React.ReactNode) => (
    <div className="mx-auto max-w-md space-y-3 pt-8">
      <h1 className="flex items-center justify-center gap-2 font-jua text-[26px] text-sky-ink"><Icon name="calendar" size={36} />교차수강 신청</h1>
      {body}
      <p className="text-center"><Link href="/class" className="text-sm text-sky-deep underline underline-offset-2">강의실로</Link></p>
      <StudentTabBar />
    </div>
  );
  const mine = (apps as CrossApp[]).filter(crossAllowed).sort((a, b) => a.cohort.localeCompare(b.cohort));
  const blocks = (await Promise.all(mine.map(async (a) => {
    const classDays = await classDaysOf(a);
    const days = crossDays(classDays, today, a.kind);
    const missed = a.kind === "onsite" ? await safe("cross.missed", async () => noShows(a, await listMyCross([a.id]), new Set((await listAttendance([a.id])).map((x) => x.day)), classDays, today), []) : [];
    const slots = crossSlots(a);
    if (days.length === 0 || slots.length === 0) return null;
    const all = (await safe("cross.apps", () => listCohortApplications(a.cohort), [])).filter(crossEligible) as CrossApp[];
    const sets = new Map<string, Set<string>>();
    for (const x of all) { const k = `${x.course}:${x.track}`; if (!sets.has(k)) sets.set(k, new Set(await classDaysOf(x))); }
    const daysOf = (x: CrossApp) => sets.get(`${x.course}:${x.track}`);
    const moves = await safe("cross.list", () => listCross(a.cohort, today), []);
    const capacity = capacityOf(await getSetting(CROSS_CAPACITY_KEY));
    const rows: CrossDay[] = days.map((day) => {
      const my = moves.find((m) => m.app_id === a.id && m.day === day)?.slot ?? null;
      return { day, label: dayLabelKo(day), mine: my,
        options: slots.map((s) => ({ slot: s, label: TIME_SLOTS[s], time: timeRange(a, s), open: a.kind === "online" || hasSeat(a, day, s, all, daysOf, moves.filter((m) => m.day === day), capacity) })) };
    });
    return { a, rows, missed };
  }))).filter((x) => x !== null);

  if (blocks.length === 0) {
    return shell(<p className="card text-center leading-relaxed text-slate-600">
      교차수강은 1 · 2월 수강생이 다른 시간대 수업을 들을 때 신청해요. 지금은 신청할 수업이 없어요.<br />현장은 수업 한 주 전 월요일부터 신청할 수 있어요.
    </p>);
  }
  return shell(
    <>
      <p className="text-center text-sm text-slate-600">신청한 날은 <b className="text-sky-ink">그 시간 불라방</b>도 열려요. 다시 보기는 등록한 시간대로 봐요.</p>
      {blocks.map(({ a, rows, missed }) => (
        <section key={a.id} className="space-y-2">
          <CrossForm missed={missed.length} online={a.kind === "online"} appId={a.id} days={rows} title={`${Number(a.cohort.slice(5, 7))}월 ${COURSES[a.course].label} ${TRACKS[a.track]}`} homeLabel={`${TIME_SLOTS[a.slot!]} ${timeRange(a, a.slot!)}`} />
        </section>
      ))}
    </>,
  );
}
