import Link from "next/link";
import { isAdmin } from "@/lib/auth";
import { getSetting, isPreview, listCohortApplications, listCross } from "@/lib/db";
import { classCohortNow } from "@/lib/classCohort";
import { scheduleDays, classDaysOf } from "@/lib/classCalendar";
import { COURSES, TIME_SLOTS, TRACKS, cohortLabel, cohortSlots, thisMonthKST, todayKST } from "@/lib/config";
import { boardRows } from "@/lib/lectureBoard";
import { CROSS_CAPACITY_KEY, capacityOf, crossEligible, crossMonth, seated, type CrossApp } from "@/lib/cross";
import { shiftMonth } from "@/lib/signupMonths";
import { dayLabelKo } from "@/lib/viewWindow";
import { adminRemoveCross, saveCrossCapacity } from "@/app/crossActions";
import AdminTabs from "../AdminTabs";
import LoginForm from "../LoginForm";
import CloseOnSubmitForm from "../CloseOnSubmitForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "교차수강 · vella_toeic", robots: { index: false } };

// 교차수강 신청 현황 (2026-12-16 Vella): 방학 달 현장 학생이 하루씩 다른 시간대로 옮기는 신청. 날짜마다 수업 칸별 앉는 인원/정원과 옮기는 학생 명단.
export default async function CrossAdmin({ searchParams }: { searchParams: Promise<{ c?: string; d?: string }> }) {
  if (!(await isAdmin())) return <LoginForm preview={isPreview} />;
  const sp = await searchParams;
  const today = todayKST();
  const now = await classCohortNow();
  const months = [...new Set([now, thisMonthKST(), shiftMonth(thisMonthKST(), 1), shiftMonth(thisMonthKST(), 2)])].filter(crossMonth).sort();
  const cohort = months.includes(sp.c ?? "") ? sp.c! : months[0] ?? "";
  const capacity = capacityOf(await getSetting(CROSS_CAPACITY_KEY));
  const seatForm = (
    <details className="text-sm text-slate-500">
      <summary className="cursor-pointer underline underline-offset-2">강의실 정원 {capacity}석 바꾸기</summary>
      <form action={saveCrossCapacity} className="card mt-2 flex flex-wrap items-end gap-2 !p-4">
        <label><span className="label">강의실 정원 (좌석 수)</span><input type="number" name="capacity" min={1} max={500} defaultValue={capacity} className="input !w-28 !py-2" /></label>
        <button className="btn !py-2 !text-sm">정원 저장</button>
        <p className="w-full text-xs text-slate-500">자리 = 정원 − 그 수업 칸에 앉는 현장 학생(납부 완료). 그날 다른 시간대로 옮겨 간 학생은 빼고 옮겨 온 학생은 더해요. 불라방 학생은 세지 않아요.</p>
      </form>
    </details>
  );
  const head = (
    <>
      <AdminTabs active="cross" />
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-jua text-2xl text-sky-ink">교차수강 신청</h2>
      </div>
    </>
  );
  if (!cohort) return <div className="space-y-5 pt-8">{head}{seatForm}<p className="card text-center text-slate-500">교차수강 신청은 2027년 1월 수업부터 받아요.</p></div>;

  const apps = (await listCohortApplications(cohort)).filter(crossEligible) as CrossApp[];
  const byId = new Map((await listCohortApplications(cohort)).map((a) => [a.id, a]));
  const sets = new Map<string, Set<string>>();
  for (const a of apps) { const k = `${a.course}:${a.track}`; if (!sets.has(k)) sets.set(k, new Set(await classDaysOf(a))); }
  const daysOf = (a: CrossApp) => sets.get(`${a.course}:${a.track}`);
  const moves = await listCross(cohort);
  const classDays = await scheduleDays(cohort, "start-all");
  const upcoming = classDays.filter((d) => d >= today);
  const d = classDays.includes(sp.d ?? "") ? sp.d! : upcoming[0] ?? classDays.at(-1) ?? "";
  const ofDay = moves.filter((m) => m.day === d);
  const seats = d ? seated(d, cohort, apps, daysOf, ofDay) : new Map<string, number>();
  const rows = boardRows(cohort);
  const href = (o: { c?: string; d?: string }) => `/admin/cross?c=${o.c ?? cohort}${o.d ?? d ? `&d=${o.d ?? d}` : ""}`;

  return (
    <div className="space-y-5 pt-8">
      {head}
      <section className="card space-y-4 !p-5">
        <div className="flex flex-wrap items-center gap-2">
          {months.map((m) => <Link key={m} href={`/admin/cross?c=${m}`} className={`rounded-full px-3 py-1.5 text-sm font-bold ${m === cohort ? "bg-sky-ink text-white" : "bg-sky-soft text-sky-ink"}`}>{cohortLabel(m)}</Link>)}
        </div>
        <div className="grid grid-cols-4 gap-2 text-center sm:grid-cols-8">
          {classDays.map((x) => { const n = moves.filter((m) => m.day === x).length; const on = x === d; return (
            <Link key={x} href={href({ d: x })} aria-current={on ? "date" : undefined} className={`flex min-h-[72px] flex-col items-center justify-center rounded-2xl border-2 leading-tight ${on ? "border-sky-deep bg-sky-deep text-white" : x < today ? "border-slate-100 bg-slate-50 text-slate-400" : "border-slate-200 bg-white text-sky-ink"}`}>
              <b className="text-[17px]">{Number(x.slice(5, 7))}/{Number(x.slice(8, 10))}</b>
              <span className={`text-[13px] ${n ? `font-bold ${on ? "" : "text-sky-deep"}` : on ? "" : "text-slate-400"}`}>{n ? `신청 ${n}` : x === today ? "오늘" : dayLabelKo(x).match(/\((.)\)/)?.[1]}</span>
            </Link>
          ); })}
        </div>
      </section>
      {d && (
        <>
          <h3 className="px-1 font-jua text-xl text-sky-ink">{dayLabelKo(d)} · 교차수강 {ofDay.length}명</h3>
          <div className={`!mt-2 grid gap-2.5 ${cohortSlots(cohort).length === 2 ? "grid-cols-2" : "grid-cols-3"}`}>
            {cohortSlots(cohort).map((s) => { const own = rows.filter((r) => r.slot === s); const n = Math.max(0, ...own.map((r) => seats.get(r.id) ?? 0)); const left = capacity - n; const come = ofDay.filter((m) => m.slot === s).length; return (
              <div key={s} className="rounded-[20px] border-2 border-slate-200 bg-white px-2 py-4 text-center">
                <p className="font-jua text-lg text-sky-ink">{TIME_SLOTS[s]}</p>
                <p className="my-1 text-slate-500"><b className="font-jua text-3xl text-sky-ink">{n}</b> / {capacity}</p>
                <p className={`text-sm font-bold ${left <= 0 ? "text-red-600" : left <= 5 ? "text-amber-600" : "text-emerald-700"}`}>{left <= 0 ? "다 참" : `${left}석 남음`}</p>
                <p className="mt-2 rounded-xl bg-sky-soft py-1.5 text-sm font-bold text-sky-ink">교차수강 {come}명</p>
              </div>
            ); })}
          </div>
        <section className="card space-y-3 !p-5">
          {ofDay.length === 0 ? <p className="text-sm text-slate-500">이날은 교차수강 신청이 없어요.</p> : (
            <ul className="divide-y divide-sky-soft text-sm">
              {[...ofDay].sort((a, b) => b.created_at.localeCompare(a.created_at)).map((m) => { const a = byId.get(m.app_id); return (
                <li key={m.id} className="flex flex-wrap items-center gap-2 py-2">
                  {a ? <Link href={`/admin/students/${a.id}`} className="font-bold text-sky-ink underline underline-offset-2">{a.name}</Link> : <b>(삭제된 신청)</b>}
                  {a && <span className="text-slate-500">{COURSES[a.course].label} {TRACKS[a.track]} · {a.kind === "online" ? "불라방" : "현장"}</span>}
                  <span className="rounded-full bg-sky-soft px-2 py-0.5 font-bold text-sky-ink">{a?.slot ? TIME_SLOTS[a.slot] : "?"} → {TIME_SLOTS[m.slot]}</span>
                  <details className="relative ml-auto">
                    <summary className="cursor-pointer list-none text-red-400">빼기</summary>
                    <CloseOnSubmitForm action={adminRemoveCross} className="absolute right-0 z-10 mt-1">
                      <input type="hidden" name="app" value={m.app_id} /><input type="hidden" name="day" value={m.day} />
                      <button className="whitespace-nowrap rounded-xl bg-red-50 px-3 py-1.5 font-bold text-red-600 shadow">신청 빼기 (원래 시간으로)</button>
                    </CloseOnSubmitForm>
                  </details>
                </li>
              ); })}
            </ul>
          )}
        </section>
          <details className="text-sm text-slate-500">
            <summary className="cursor-pointer underline underline-offset-2">수업별 자리 자세히 보기</summary>
          <div className="card mt-2 overflow-x-auto !p-4">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead><tr className="border-b border-sky-main text-slate-500"><th className="py-2">시간대</th><th>수업</th><th>시간</th><th>앉는 인원</th><th>남은 자리</th></tr></thead>
              <tbody>
                {cohortSlots(cohort).flatMap((s) => rows.filter((r) => r.slot === s).map((r) => { const n = seats.get(r.id) ?? 0; const left = capacity - n; return (
                  <tr key={r.id} className="border-b border-sky-soft">
                    <td className="py-2 font-bold text-sky-ink">{TIME_SLOTS[s]}</td><td>{r.label}</td><td className="tabular-nums text-slate-500">{r.from}~{r.to}</td>
                    <td className="tabular-nums"><b>{n}</b> / {capacity}</td>
                    <td className={`font-bold tabular-nums ${left <= 0 ? "text-red-600" : left <= 5 ? "text-amber-600" : "text-emerald-700"}`}>{left <= 0 ? "다 참" : `${left}석`}</td>
                  </tr>
                ); }))}
              </tbody>
            </table>
          </div>
          </details>
          {seatForm}
        </>
      )}
    </div>
  );
}
