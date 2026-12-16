import { safe } from "@/lib/safe";
import { scheduleDays } from "@/lib/classCalendar";
import { shiftMonth } from "@/lib/signupMonths";
import Icon from "@/components/Icon";
import Link from "next/link";
import { isAdmin } from "@/lib/auth";
import { isPreview, type TestResult } from "@/lib/db";
import { SLOT_ORDER, TIME_SLOTS, cohortLabel, isTimeSlot, isVacation, slotIcon, slotTag, todayKST, type TimeSlot } from "@/lib/config";
import { SCHEDULE_CLASSES, type ScheduleClass } from "@/lib/schedule";
import { cohortTestStats, planFor, type StudentTestStat } from "@/lib/dailyTests";
import { dayNumber, testPlan, TEST_LABEL, type TestSpec } from "@/lib/tests";
import { specialDay } from "@/lib/special";
import { saveTestOverrideAction, setTestDoubleAction } from "@/app/actions";
import AdminTabs from "../AdminTabs";
import LoginForm from "../LoginForm";
import CloseOnSubmitForm from "../CloseOnSubmitForm";
import AutoRefresh from "./AutoRefresh";
import Bars from "./Bars";
import StudyDays from "../study/StudyDays";

export const dynamic = "force-dynamic";
export const metadata = { title: "오늘의 테스트 · vella_toeic", robots: { index: false } };

const GROUPS: [string, string][] = [["all", "전체"], ["solve-all", "문풀 종합"], ["solve-mw", "문풀 격일 월수"], ["solve-tt", "문풀 격일 화목"], ["intensive-all", "속성반"]];
const SLOTS: [string, string][] = [["all", "전체"], ["am", "오전반"], ["af", "오후반"], ["pm", "저녁반"]];

// 점수 분포: 문항 수를 5칸으로 나눠요 (예: 30문항 → 0~5, 6~11, …)
function distribution(results: TestResult[], questions: number) {
  const size = Math.ceil((questions + 1) / 5);
  return Array.from({ length: 5 }, (_, i) => {
    const lo = i * size, hi = Math.min(questions, lo + size - 1);
    return { label: lo === hi ? `${lo}` : `${lo}~${hi}`, value: results.filter((r) => r.score >= lo && r.score <= hi).length };
  }).reverse();
}

function wrongRank(results: TestResult[], top = 10) {
  const count = new Map<number, number>();
  for (const r of results) for (const w of r.wrong) count.set(w, (count.get(w) ?? 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, top).map(([n, c]) => ({ label: `${n}번`, value: c }));
}

export default async function TestsAdmin({ searchParams }: { searchParams: Promise<{ d?: string; g?: string; t?: string; tv?: string; view?: string; sort?: string }> }) {
  if (!(await isAdmin())) return <LoginForm preview={isPreview} />;
  const today = todayKST();
  const sp = await searchParams;
  const d = /^\d{4}-\d{2}-\d{2}$/.test(sp.d ?? "") ? sp.d! : today;
  const g = GROUPS.some(([k]) => k === sp.g) ? sp.g! : "all";
  const t = SLOTS.some(([k]) => k === sp.t) ? sp.t! : "all";
  // 수업용 보기: tv=am(오전반) / tv=pm(저녁반) / tv=1(전체)
  const tv = (sp.tv && isTimeSlot(sp.tv)) || sp.tv === "1" ? sp.tv! : "";
  const sort = sp.sort === "rank" ? "rank" : "time"; // 학생 점수: 제출 순서(기본) / 점수 순위
  const cohort = d.slice(0, 7);
  const link = (patch: Record<string, string>) => `/admin/tests?${new URLSearchParams(Object.entries({ d, g, t, tv, sort, ...patch }).filter(([, v]) => v))}`;

  const [{ stats, plan, classDays }, { solveAllDays, overrides, doubles }] = await Promise.all([cohortTestStats(cohort, today), planFor(cohort)]);
  const autoPlan = testPlan(cohort, solveAllDays, [], doubles);
  // ◀ ▶ 이전·다음 수업일 (2026-12-15 Vella: 출석·숙제처럼 버튼 하나로). 그 달 수업일 밖이면 앞뒤 달 수업일에서 찾아요.
  const sortedDays = [...solveAllDays].sort();
  const prevDay = sortedDays.filter((x) => x < d).at(-1)
    ?? (await safe("tests.prevDays", () => scheduleDays(shiftMonth(cohort, -1), "solve-all"), [] as string[])).filter((x) => x < d).sort().at(-1) ?? null;
  const nextDay = sortedDays.find((x) => x > d)
    ?? (await safe("tests.nextDays", () => scheduleDays(shiftMonth(cohort, 1), "solve-all"), [] as string[])).filter((x) => x > d).sort()[0] ?? null;
  // 문풀반·속성반 시간대: 평달 오전·저녁 / 방학 시간표 달(1~2월) 오전·오후 (그 밖의 시간대는 학생이 있을 때만)
  const classSlots: TimeSlot[] = SLOT_ORDER.filter((sl) => (isVacation(cohort) ? sl !== "pm" : sl !== "af") || stats.some((x) => x.app.slot === sl));
  const inGroup = (s: StudentTestStat) => (g === "all" || s.klass === g) && (t === "all" || s.app.slot === t);
  const group = stats.filter(inGroup);

  // ── 학생별 기록 보기 ──
  if (sp.view === "students") {
    return (
      <div className="space-y-5 pt-8">
        <AdminTabs active="tests" />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-jua text-2xl text-sky-ink">{cohortLabel(cohort)} 학생별 테스트 기록</h2>
          <div className="flex gap-2">
            <Link href={link({ view: "" })} className="btn-ghost !py-2 text-sm">← 오늘의 테스트</Link>
            <a href={`/admin/tests/csv?c=${cohort}`} className="btn !py-2 !text-sm">CSV 받기</a>
          </div>
        </div>
        <Filters slots={classSlots} link={link} g={g} t={t} />
        <div className="card overflow-x-auto !p-4">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead><tr className="border-b border-sky-main text-slate-500"><th className="py-2">이름</th><th>반</th><th>시간</th><th>단어 평균</th><th>RC 평균</th><th>미제출</th><th>최근 3회</th></tr></thead>
            <tbody>
              {[...group].sort((a, b) => Number(b.declining) - Number(a.declining) || b.missing - a.missing || a.app.name.localeCompare(b.app.name, "ko")).map((s) => (
                <tr key={s.app.id} className="border-b border-sky-soft">
                  <td className="py-2 font-bold text-sky-ink"><Link href={`/admin/students/${s.app.id}`} className="underline decoration-sky-main underline-offset-2">{s.app.name}</Link></td>
                  <td>{SCHEDULE_CLASSES[s.klass]}</td>
                  <td>{s.app.slot ? TIME_SLOTS[s.app.slot] : "-"}</td>
                  <td>{s.avg.word ?? "-"}{s.avg.word !== null && "%"}</td>
                  <td>{s.avg.rc ?? "-"}{s.avg.rc !== null && "%"}</td>
                  <td className={s.missing > 0 ? "font-bold text-amber-600" : ""}>{s.missing}회</td>
                  <td>{s.declining ? <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-bold text-red-600"><Icon name="chart" size={14} className="mr-1" />연속 하락</span> : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {group.length === 0 && <p className="py-4 text-center text-slate-500">해당 학생이 없어요.</p>}
        </div>
      </div>
    );
  }

  // ── 그날 테스트: 오전반 / 저녁반을 나란히 ──
  const specs: TestSpec[] = plan.get(d) ?? [];
  const dayNo = dayNumber(solveAllDays, d);
  const byClass = stats.filter((s) => g === "all" || s.klass === g); // 나란히 보기는 반만 거르고 시간대는 칸으로 나눠요
  const slotsShown: (TimeSlot | null)[] = [...classSlots];
  if (byClass.some((s) => !s.app.slot)) slotsShown.push(null); // 예전 신청 중 시간 미정이 남아 있으면 따로
  const slotName = (sl: TimeSlot | null) => slotTag(sl);
  const view = (spec: TestSpec, sl: TimeSlot | null) => {
    const expected = byClass.filter((s) => (s.app.slot ?? null) === sl && (classDays.get(s.klass) ?? []).includes(d));
    const results = expected
      .map((s) => ({ s, r: s.results.find((r) => r.day === d && r.kind === spec.kind && r.test_no === spec.no) }))
      .filter((x): x is { s: StudentTestStat; r: TestResult } => !!x.r)
      .sort((a, b) => (sort === "rank" ? b.r.score - a.r.score : 0) || a.r.submitted_at.localeCompare(b.r.submitted_at));
    const missing = expected.filter((s) => !results.some((x) => x.s.app.id === s.app.id));
    const avg = results.length ? results.reduce((sum, x) => sum + x.r.score, 0) / results.length : 0;
    return { expected, results, missing, avg };
  };

  if (tv) {
    const tvSlots = tv === "1" ? slotsShown : [tv as TimeSlot];
    return (
      <div className="space-y-8 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-jua text-4xl text-sky-ink"><Icon name="stopwatch" size={44} className="mr-1" />{specialDay(d)} 오늘의 테스트{tv !== "1" ? ` · ${slotName(tv as TimeSlot)}` : ""}</p>
          <div className="flex items-center gap-3"><AutoRefresh /><Link href={link({ tv: "" })} className="text-sm text-slate-400 underline">관리 화면으로</Link></div>
        </div>
        {specs.length === 0 && <p className="font-jua text-3xl text-slate-400">오늘은 테스트가 없어요</p>}
        <div className="grid gap-6 lg:grid-cols-2">
          {specs.flatMap((spec) => tvSlots.map((sl) => {
            const { expected, results, avg } = view(spec, sl);
            const rank = wrongRank(results.map((x) => x.r), 5);
            return (
              <section key={`${spec.kind}${spec.no}-${sl}`} className="card space-y-5 !p-8">
                <p className="font-jua text-4xl text-sky-ink">{TEST_LABEL[spec.kind]} {spec.no}{tv === "1" ? <span className="text-2xl text-slate-500"> · {slotName(sl)}</span> : null}</p>
                <div className="grid grid-cols-2 gap-4 text-center">
                  <div><p className="text-xl text-slate-500">제출</p><p className="font-jua text-6xl text-sky-deep">{results.length}<span className="text-3xl text-slate-400">/{expected.length}</span></p></div>
                  <div><p className="text-xl text-slate-500">평균</p><p className="font-jua text-6xl text-sky-deep">{results.length ? avg.toFixed(1) : "-"}<span className="text-3xl text-slate-400">/{spec.questions}</span></p></div>
                </div>
                {spec.kind === "rc" && (
                  <div>
                    <p className="mb-3 font-jua text-2xl text-sky-ink">많이 틀린 번호</p>
                    {rank.length ? <Bars rows={rank} big /> : <p className="text-xl text-slate-400">아직 없어요</p>}
                  </div>
                )}
              </section>
            );
          }))}
        </div>
      </div>
    );
  }

  const chip = (on: boolean) => `rounded-full px-3 py-1.5 text-sm font-bold ${on ? "bg-sky-ink text-white" : "bg-white text-sky-ink"}`;

  return (
    <div className="space-y-5 pt-8">
      <AdminTabs active="tests" />
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          {dayNo ? <p className="text-sm text-slate-500">문풀 종합 DAY {dayNo}</p> : null}
          <h2 className="flex items-center gap-1 font-jua text-2xl text-sky-ink"><Icon name="stopwatch" size={30} />{specialDay(d)} 오늘의 테스트</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="flex items-center gap-1">
            {prevDay ? <Link href={link({ d: prevDay })} aria-label="이전 수업일" title={specialDay(prevDay)} className="btn-ghost !px-3 !py-2 text-sm">◀ 이전</Link> : <span className="btn-ghost !px-3 !py-2 text-sm opacity-40">◀ 이전</span>}
            {d !== today && <Link href={link({ d: today })} className="btn-ghost !px-3 !py-2 text-sm">오늘</Link>}
            {nextDay ? <Link href={link({ d: nextDay })} aria-label="다음 수업일" title={specialDay(nextDay)} className="btn-ghost !px-3 !py-2 text-sm">다음 ▶</Link> : <span className="btn-ghost !px-3 !py-2 text-sm opacity-40">다음 ▶</span>}
          </div>
          <form className="flex gap-1"><input type="date" name="d" defaultValue={d} className="input !w-auto !py-2" /><input type="hidden" name="g" value={g} /><input type="hidden" name="sort" value={sort} /><button className="btn-ghost !py-2 text-sm">날짜 보기</button></form>
          {classSlots.map((sl) => <Link key={sl} href={link({ tv: sl })} className="btn gap-1 !py-2 !text-sm"><Icon name={slotIcon(sl)} size={18} />{TIME_SLOTS[sl]} 수업용</Link>)}
          <Link href={link({ view: "students" })} className="btn-ghost !py-2 text-sm">학생별 기록</Link>
          <a href="#study" className="btn-ghost !py-2 text-sm">스터디 인증 ↓</a>
        </div>
      </div>
      <AutoRefresh />
      <div className="flex flex-wrap gap-2">{GROUPS.map(([k, l]) => <Link key={k} href={link({ g: k })} className={`rounded-full px-3 py-1.5 text-sm font-bold ${g === k ? "bg-sky-deep text-white" : "bg-white text-sky-ink"}`}>{l}</Link>)}</div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-bold text-slate-500">학생 점수 순서</span>
        <Link href={link({ sort: "time" })} className={chip(sort === "time")}>제출한 순서</Link>
        <Link href={link({ sort: "rank" })} className={chip(sort === "rank")}>점수 순위</Link>
      </div>

      {specs.length === 0 && <p className="card text-center text-slate-500">이 날짜에는 테스트가 없어요. (DAY 1이거나 문풀반 종합 수업일이 아니에요)</p>}

      {/* 오전반 → 저녁반 순서로 묶고, 그 안에 단어 TEST · RC TEST를 나란히 (2026-12-09 Vella: 단어-RC가 아니라 오전반 단어+RC / 저녁반 단어+RC) */}
      {/* 2026-12-16 Vella: 시간대를 위아래로 넘기며 보지 않게 — 오전반 · 저녁반을 세로 칸으로 나란히 세우고, 칸 안에 단어 TEST → RC TEST를 위아래로 */}
      {specs.length > 0 && <div className={`grid items-start gap-4 ${slotsShown.length >= 3 ? "lg:grid-cols-3" : slotsShown.length === 2 ? "lg:grid-cols-2" : ""}`}>{slotsShown.map((sl) => (
        <details key={String(sl)} open className="group/slot card min-w-0 space-y-4">
          {/* 제목 줄을 누르면 그 시간대(단어+RC)가 통째로 접혀요 */}
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-1 font-jua text-2xl text-sky-ink"><Icon name={slotIcon(sl)} size={28} />{slotName(sl)}</span>
            <span className="rounded-full bg-sky-soft px-3 py-1 text-sm font-bold text-sky-deep"><span className="group-open/slot:hidden">펼치기</span><span className="hidden group-open/slot:inline">접기</span></span>
          </summary>
          <div className={`grid items-start gap-4 ${slotsShown.length === 1 ? "lg:grid-cols-2" : ""}`}>
            {specs.map((spec) => {
              const { expected, results, missing, avg } = view(spec, sl);
              const rank = wrongRank(results.map((x) => x.r));
              return (
                <div key={`${spec.kind}${spec.no}`} className="space-y-4 rounded-2xl bg-sky-soft/60 p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                    <p className="font-jua text-xl text-sky-ink">{TEST_LABEL[spec.kind]} {spec.no} <span className="text-sm text-slate-400">· {spec.questions}문항</span></p>
                    <p className="text-sm text-slate-500">제출 <b className="text-sky-ink">{results.length}</b>/{expected.length}명 · 평균 <b className="text-sky-ink">{results.length ? avg.toFixed(1) : "-"}</b>점</p>
                  </div>
                  <div>
                    <p className="mb-1.5 text-sm font-bold text-slate-500">점수 분포</p>
                    <Bars rows={distribution(results.map((x) => x.r), spec.questions)} />
                  </div>
                  {spec.kind === "rc" && (
                    <div>
                      <p className="mb-1.5 text-sm font-bold text-slate-500">많이 틀린 번호</p>
                      {rank.length ? <Bars rows={rank} /> : <p className="text-sm text-slate-400">틀린 번호를 고른 학생이 아직 없어요.</p>}
                    </div>
                  )}
                  <div>
                    <p className="mb-1.5 text-sm font-bold text-slate-500">학생별 점수 ({sort === "rank" ? "점수 순위" : "제출한 순서"})</p>
                    <ol className="space-y-1 text-sm">
                      {results.map(({ s, r }, i) => (
                        <li key={s.app.id} className="flex items-center gap-2 rounded-lg bg-white px-2.5 py-1.5">
                          <span className="w-5 text-right text-xs text-slate-400">{i + 1}</span>
                          <Link href={`/admin/students/${s.app.id}`} className="flex-1 hover:underline">{s.app.name}</Link>
                          <span className="text-xs text-slate-400">{new Date(r.submitted_at).toLocaleTimeString("ko-KR", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit" })}</span>
                          <b className="w-10 text-right text-sky-ink">{r.score}</b>
                        </li>
                      ))}
                    </ol>
                    {results.length === 0 && <p className="text-sm text-slate-400">아직 제출한 학생이 없어요.</p>}
                    {missing.length > 0 && <p className="mt-2 rounded-xl bg-amber-50 p-2 text-sm text-amber-700">미제출 {missing.length}명: {missing.map((s) => s.app.name).join(", ")}</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </details>
      ))}</div>}

      {/* 스터디 인증: 그날 올라온 것만 테스트 아래에 함께 (2026-12-09 Vella) */}
      <div id="study" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-1 font-jua text-2xl text-sky-ink"><Icon name="people" size={30} />{specialDay(d)} 스터디 인증</h2>
          <Link href="/admin/study" className="text-sm text-sky-deep underline">모든 날짜 보기</Link>
        </div>
        <StudyDays cohort={cohort} day={d} />
      </div>

      <section className="card space-y-2 text-sm">
        <p className="flex items-center gap-1 font-jua text-lg text-sky-ink"><Icon name="plus" size={22} />{specialDay(d)} 테스트 두 개 보는 날</p>
        <p className="text-xs text-slate-500">켜면 그날 그 테스트를 2개 보고, 다음 수업부터 번호가 하나씩 밀려요. 학생 화면에 바로 반영돼요. (미리 낸 다음 수업 테스트가 있으면 번호가 바뀌기 전에 정해 주세요)</p>
        <div className="flex flex-wrap gap-2">
          {(["word", "rc"] as const).map((kind) => {
            const on = doubles.some((x) => x.day === d && x.kind === kind);
            return (
              <form key={kind} action={setTestDoubleAction}>
                <input type="hidden" name="day" value={d} />
                <input type="hidden" name="kind" value={kind} />
                <input type="hidden" name="on" value={on ? "0" : "1"} />
                <button className={`rounded-full px-4 py-2 font-bold ${on ? "bg-sky-deep text-white" : "bg-sky-soft text-sky-ink"}`}>
                  {on ? "✓ " : ""}{TEST_LABEL[kind]} 2개{on ? " (켜짐 · 누르면 끄기)" : ""}
                </button>
              </form>
            );
          })}
        </div>
        {doubles.length > 0 && (
          <p className="text-xs text-slate-600">이번 달 두 개 보는 날: {[...doubles].sort((a, b) => a.day.localeCompare(b.day)).map((x) => `${specialDay(x.day)} ${TEST_LABEL[x.kind]}`).join(" · ")}</p>
        )}
      </section>

      <details className="card">
        <summary className="font-jua cursor-pointer text-lg text-sky-ink"><Icon name="edit" size={22} className="mr-1" />이 날짜 테스트 번호·문항 수 직접 고치기 (예외용)</summary>
        <div className="mt-3 space-y-3 text-sm">
          {(["word", "rc"] as const).map((kind) => {
            const auto = autoPlan.get(d)?.find((x) => x.kind === kind);
            const now = plan.get(d)?.find((x) => x.kind === kind);
            const changed = overrides.some((o) => o.day === d && o.kind === kind);
            return (
              <CloseOnSubmitForm key={kind} action={saveTestOverrideAction} className="flex flex-wrap items-end gap-2 rounded-2xl bg-sky-soft p-3">
                <input type="hidden" name="day" value={d} />
                <input type="hidden" name="kind" value={kind} />
                <p className="w-full"><b>{TEST_LABEL[kind]}</b> · 자동 계산: {auto ? `${auto.no}번 (${auto.questions}문항)` : "없음"} · 지금: {now ? `${now.no}번 (${now.questions}문항)` : "없음"} {changed && <span className="font-bold text-amber-600">· 직접 고친 값</span>}</p>
                <label>번호<input name="test_no" type="number" min={1} max={99} defaultValue={now?.no ?? auto?.no ?? ""} className="input !w-20 !py-1.5" /></label>
                <label>문항 수<input name="questions" type="number" min={1} max={100} defaultValue={now?.questions ?? auto?.questions ?? ""} className="input !w-20 !py-1.5" /></label>
                <button className="btn !py-2 !text-sm">저장</button>
                <button name="none" value="1" className="btn-ghost !py-2 text-sm">이날 이 테스트 없음</button>
                {changed && <button name="reset" value="1" className="btn-ghost !py-2 text-sm">자동 계산으로 되돌리기</button>}
              </CloseOnSubmitForm>
            );
          })}
        </div>
      </details>
    </div>
  );
}

function Filters({ link, g, t, slots: classSlots }: { link: (p: Record<string, string>) => string; g: string; t: string; slots: TimeSlot[] }) {
  const chip = (on: boolean) => `rounded-full px-3 py-1.5 text-sm font-bold ${on ? "bg-sky-deep text-white" : "bg-white text-sky-ink"}`;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">{GROUPS.map(([k, l]) => <Link key={k} href={link({ g: k })} className={chip(g === k)}>{l}</Link>)}</div>
      <div className="flex flex-wrap gap-2">{SLOTS.filter(([k]) => k === "all" || classSlots.includes(k as TimeSlot)).map(([k, l]) => <Link key={k} href={link({ t: k })} className={chip(t === k)}>{k !== "all" && <Icon name={slotIcon(k as TimeSlot)} size={16} className="mr-1" />}{l}</Link>)}</div>
    </div>
  );
}
