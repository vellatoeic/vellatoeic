import Link from "next/link";
import { isAdmin } from "@/lib/auth";
import { isPreview, listApplications, listReplayPasses } from "@/lib/db";
import { canWatch } from "@/lib/access";
import { classCohortNow } from "@/lib/classCohort";
import { scheduleDays } from "@/lib/classCalendar";
import { COURSES, TRACKS, cohortLabel, classSlotLabel, todayKST } from "@/lib/config";
import { SCHEDULE_CLASSES, type ScheduleClass } from "@/lib/schedule";
import { shiftMonth } from "@/lib/signupMonths";
import { dayLabelKo } from "@/lib/viewWindow";
import { defaultUntil, grantCohorts, passActive, replayEligible, tookCourses } from "@/lib/replay";
import { sameStudent } from "@/lib/replayStudents";
import AdminTabs from "../AdminTabs";
import LoginForm from "../LoginForm";
import GrantForm, { type Row } from "./GrantForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "다시보기 수강권 · vella_toeic", robots: { index: false } };

const STATUS: Record<string, string> = { pending: "입금 대기", paid: "납부 완료", shipped: "납부 완료", refunded: "환불", cancelled: "취소" };
const lastDays = async (cohort: string) => Promise.all((Object.keys(SCHEDULE_CLASSES) as ScheduleClass[]).map(async (k) => (await scheduleDays(cohort, k)).at(-1) ?? ""));
const kst = (iso: string) => new Date(Date.parse(iso) + 9 * 3600 * 1000).toISOString().slice(0, 10);
const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;

// 지난달 다시보기 수강권 (2026-12-24 Vella): 매달, 쌤이 학생을 골라 '○월 시작반/문풀반 다시보기'를 넣어요.
export default async function ReplayAdmin({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  if (!(await isAdmin())) return <LoginForm preview={isPreview} />;
  const sp = await searchParams;
  const today = todayKST();
  const now = await classCohortNow();
  const nowEnd = (await lastDays(now)).filter(Boolean).sort().at(-1) ?? "";
  const months = grantCohorts(now, !!nowEnd && today >= nowEnd);
  const cohort = months.includes(sp.m ?? "") ? sp.m! : months[0] ?? "";
  const chip = (on: boolean) => `rounded-full px-3 py-1.5 text-sm font-bold ${on ? "bg-sky-deep text-white" : "bg-white text-sky-ink"}`;
  const head = (
    <>
      <AdminTabs active="replay" />
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-jua text-2xl text-sky-ink">지난달 다시보기 수강권</h2>
        <span className="text-sm text-slate-500">주 4일 완강(주 2일은 두 달) 학생 · 강의 영상만 · 종강 다음 날부터 끊기지 않게</span>
      </div>
    </>
  );
  if (!cohort) return <div className="space-y-4">{head}<p className="card text-slate-500">아직 넣을 달이 없어요. 이번 달 종강일부터 이번 달 강의의 수강권을 넣을 수 있어요.</p></div>;

  const [all, passes, nextLast, end] = await Promise.all([listApplications(), listReplayPasses({ cohort }), lastDays(shiftMonth(cohort, 1)), lastDays(cohort)]);
  const first = (await scheduleDays(cohort, "start-all"))[0] ?? "";
  const until = defaultUntil(nextLast);
  const endDay = end.filter(Boolean).sort().at(-1) ?? "";
  const rows: Row[] = all.filter((a) => a.cohort === cohort && canWatch(a)).sort((a, b) => b.created_at.localeCompare(a.created_at)).map((a) => {
    const others = all.filter((b) => sameStudent(a, b));
    const e = replayEligible(a, others);
    const applied = kst(a.created_at);
    const strong = (b: typeof a) => (!!a.student_no && String(a.student_no) === String(b.student_no ?? "")) || (!!a.account_id && a.account_id === b.account_id);
    return {
      id: a.id, name: a.name, klass: classSlotLabel(a), kind: a.kind === "online" ? "불라방" : "현장", applied: md(applied),
      ok: e.ok, why: e.why, took: tookCourses(a), late: first && applied > first ? md(applied) : null,
      passes: passes.filter((p) => p.app_id === a.id).map((p) => ({ id: p.id, course: p.course, until: p.until, untilLabel: dayLabelKo(p.until), active: passActive(p, today) })),
      history: [a, ...others].sort((x, y) => y.cohort.localeCompare(x.cohort)).map((b) => ({ cohort: cohortLabel(b.cohort), text: `${COURSES[b.course].label} ${TRACKS[b.track]} · ${b.kind === "online" ? "불라방" : "현장"}`, status: STATUS[b.status] ?? b.status, nameOnly: b.id !== a.id && !strong(b) })),
    };
  });
  const month = Number(cohort.slice(5));

  return (
    <div className="space-y-4">
      {head}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-slate-500">다시 볼 달</span>
        {months.map((m) => <Link key={m} href={`/admin/replay?m=${m}`} className={chip(m === cohort)}>{cohortLabel(m)} 강의</Link>)}
      </div>
      <p className="rounded-2xl bg-sky-soft px-4 py-3 text-sm text-slate-600">
        {cohortLabel(cohort)} 종강일 {endDay ? dayLabelKo(endDay) : "미정"} → 수강권을 넣으면 그 뒤로도 끊기지 않고 <b className="text-sky-ink">끝나는 날</b>까지 {month}월 강의를 봐요.
        끝나는 날 기본값은 {cohortLabel(shiftMonth(cohort, 1))} 종강일{until ? ` ${dayLabelKo(until)}` : " (일정표에 수업일이 없어 직접 골라 주세요)"}이에요.
        수강권이 없는 {month}월 수강생은 지금처럼 다음 달 개강 전날까지만 보고, 그 뒤에는 구매 안내가 보여요.
      </p>
      <GrantForm key={cohort} cohort={cohort} month={month} until={until} rows={rows} />
    </div>
  );
}
