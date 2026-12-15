import Link from "next/link";
import Icon from "@/components/Icon";
import StudentLogin from "@/app/class/StudentLogin";
import { activeStudentApps } from "@/lib/student";
import { getSetting, listCohortApplications, listCross } from "@/lib/db";
import { classDaysOf } from "@/lib/classCalendar";
import { CLASSROOM, COURSES, TIME_SLOTS, TRACKS, timeRange, todayKST } from "@/lib/config";
import { CROSS_CAPACITY_KEY, capacityOf, crossDays, crossEligible, crossMonth, crossSlots, hasSeat, type CrossApp } from "@/lib/cross";
import { dayLabelKo } from "@/lib/viewWindow";
import { safe } from "@/lib/safe";
import CrossForm, { type CrossDay } from "./CrossForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "교차수강 신청 · vella_toeic", robots: { index: false } };

// 교차수강 신청 (2026-12-16 Vella): 방학 달에는 좌석이 모자라 현장 학생이 다른 시간대로 올 때 하루씩 미리 신청해요.
// 전날까지 · 자리 있으면 바로 확정 · 남은 자리 수는 보여주지 않아요(자리 없음만). 규칙 lib/cross.ts.
export default async function CrossPage() {
  const { loggedIn, apps } = await activeStudentApps();
  if (!loggedIn) return <StudentLogin next="/class/cross" note="강의실과 같은 이름·비밀번호로 들어와요." socialNote="강의실과 같은 구글·카카오 계정으로 들어와요." />;
  const today = todayKST();
  const shell = (body: React.ReactNode) => (
    <div className="mx-auto max-w-md space-y-3 pt-8">
      <h1 className="flex items-center justify-center gap-2 font-jua text-[26px] text-sky-ink"><Icon name="calendar" size={36} />교차수강 신청</h1>
      {body}
      <p className="text-center"><Link href="/class" className="text-sm text-sky-deep underline underline-offset-2">강의실로</Link></p>
    </div>
  );
  const mine = (apps as CrossApp[]).filter(crossEligible).sort((a, b) => a.cohort.localeCompare(b.cohort));
  const blocks = (await Promise.all(mine.map(async (a) => {
    const days = crossDays(await classDaysOf(a), today);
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
      return { day, label: dayLabelKo(day), mine: my, mineLabel: my ? `${TIME_SLOTS[my]} ${timeRange(a, my)}` : null,
        options: slots.map((s) => ({ slot: s, label: TIME_SLOTS[s], time: timeRange(a, s), open: hasSeat(a, day, s, all, daysOf, moves.filter((m) => m.day === day), capacity) })) };
    });
    return { a, rows };
  }))).filter((x) => x !== null);

  if (blocks.length === 0) {
    const online = apps.some((a) => crossMonth(a.cohort) && a.kind === "online");
    return shell(<p className="card text-center leading-relaxed text-slate-600">
      {online ? "불라방 수강생은 신청 없이 오전 · 오후 · 저녁 수업을 자유롭게 들을 수 있어요." : "교차수강 신청은 방학 달(1 · 2월) 현장 수강생이 다른 시간대 수업에 올 때 써요. 지금은 신청할 수업이 없어요."}
    </p>);
  }
  return shell(
    <>
      <div className="card space-y-1.5 text-sm leading-relaxed text-slate-600">
        <p><b className="text-sky-ink">방학에는 좌석이 정해져 있어요.</b> 다른 시간대 수업에 오려면 그날을 미리 신청해 주세요.</p>
        <p>· 수업 <b>전날까지</b> 신청 · 취소할 수 있어요.</p>
        <p>· 자리가 있으면 누르는 즉시 확정돼요(선착순).</p>
        <p>· 신청하지 않은 날은 원래 시간에 {CLASSROOM}로 와 주세요.</p>
      </div>
      {blocks.map(({ a, rows }) => (
        <section key={a.id} className="space-y-2">
          <p className="px-1 font-jua text-lg text-sky-ink">{Number(a.cohort.slice(5, 7))}월 · {COURSES[a.course].label} {TRACKS[a.track]}</p>
          <CrossForm appId={a.id} days={rows} homeLabel={`${TIME_SLOTS[a.slot!]} ${timeRange(a, a.slot!)}`} />
        </section>
      ))}
    </>,
  );
}
