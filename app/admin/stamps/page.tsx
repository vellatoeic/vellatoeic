import Icon from "@/components/Icon";
import Link from "next/link";
import CardSearch from "./CardSearch";
import { COURSES, KINDS, TIME_SLOTS, TRACKS, cohortLabel, cohortSlots, dayLabel, isTimeSlot, isVacation, slotIcon, slotTag, todayKST, type CourseId, type TimeSlot, type Track } from "@/lib/config";
import { listCross, getSetting, listCohortApplications, listHomeworkPosts, listHomeworkRequests, listStamps, currentCohort, isPreview, type Application, type Attendance } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { canWatch } from "@/lib/access";
import { classDaysOf, holidaysOf } from "@/lib/classCalendar";
import { specialDay } from "@/lib/special";
import { isHomeworkStickerEligible } from "@/lib/schedule";
import { watchSummary, WATCH_CATEGORIES, WATCH_RULES, isWatchCategory, type WatchCategory, type WatchSummary } from "@/lib/watchlist";
import CopyText from "../CopyText";
import { bulkStamp, cleanupPhotos, cycleAttendance, cycleHomework, removeHomeworkPostPhoto, saveHomeworkPosts } from "@/app/actions";
import CloseOnSubmitForm from "../CloseOnSubmitForm";
import PostPhotoUpload from "./PostPhotoUpload";
import { oldAnswerKey, oldBookIds, oldBookKey, usesSolveRc } from "@/lib/oldBook";
import { requestItems, tallyRequests } from "@/lib/homeworkFormat";
import SelectAll from "../SelectAll";
import GiftAdmin from "./GiftAdmin";
import LoginForm from "../LoginForm";
import AdminTabs from "../AdminTabs";
import TodayBoard from "../TodayBoard";
import { classCohortNow } from "@/lib/classCohort";
import { studentDays, studentStartDay } from "@/lib/studentDays";

export const dynamic = "force-dynamic";
export const metadata = { title: "출결 · vella_toeic", robots: { index: false } };

type SlotKey = TimeSlot | null;
const SLOT_NAME = (s: SlotKey) => slotTag(s);

// 칸 표시: ● 출석 / ◐ 지각 / · 결석 / 빈칸 = 아직 안 온 날(오늘 이후, 오늘 아직 기록 없음)
function mark(rec: Attendance | undefined, day: string, today: string) {
  if (rec) return rec.late ? { t: "◐", cls: "text-amber-500", label: "지각" } : { t: "●", cls: "text-sky-deep", label: "출석" };
  if (day >= today) return { t: "", cls: "", label: "아직" };
  return { t: "·", cls: "text-red-400", label: "결석" };
}

const shiftDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

export default async function Stamps({ searchParams }: { searchParams: Promise<{ bs?: string; bc?: string; b?: string; d?: string; t?: string; q?: string; wc?: string; wb?: string; wt?: string; gc?: string; gq?: string }> }) {
  if (!(await isAdmin())) return <LoginForm preview={isPreview} />;
  const sp = await searchParams;
  const cohort = await classCohortNow(); // 수업 기수(날짜 기준)
  const hwPosts = await listHomeworkPosts(cohort).catch(() => []); // 그날 숙제 글 (SQL 55)
  const answerUrls = { start: await getSetting(`answer_url:${cohort}:start`), solve: await getSetting(`answer_url:${cohort}:solve`) }; // 답안 확인 링크 (반별)
  const oldAnswerUrl = await getSetting(oldAnswerKey(cohort)); // 이전 버전 교재 학생용 단어 테스트 답안 (lib/oldBook.ts)
  const oldIds = oldBookIds(await getSetting(oldBookKey(cohort)));
  const today = todayKST();
  const t = sp.t ?? "am";
  // 이 달의 시간대 (방학 시간표 달은 오전·오후·저녁)
  const monthSlots = cohortSlots(cohort);
  const SLOT_FILTERS: [string, string][] = [...monthSlots.map((sl) => [sl, TIME_SLOTS[sl]] as [string, string]), ["all", "전체"]];

  const everyone = (await listCohortApplications(cohort)).filter(canWatch);
  // 이전 교재 표시 후보: 문풀반 RC 교재를 받는 불라방 학생 (이미 표시한 학생이 먼저, 그다음 최신 신청순)
  const oldPick = everyone.filter((a) => oldIds.includes(a.id) || (a.kind === "online" && usesSolveRc(a)))
    .sort((a, b) => Number(oldIds.includes(b.id)) - Number(oldIds.includes(a.id)) || b.created_at.localeCompare(a.created_at));
  const holidays = await holidaysOf(cohort);
  const { attendance, homework } = await listStamps(everyone.map((a) => a.id));
  const rec = (id: string, day: string) => attendance.find((x) => x.app_id === id && x.day === day);
  const hw = (id: string, day: string) => homework.find((x) => x.app_id === id && x.day === day);

  // 반(신청한 반) 목록과 반별 수업일 (공휴일 제외)
  const classTabs = await Promise.all((Object.keys(COURSES) as CourseId[]).flatMap((co) =>
    (Object.keys(TRACKS) as Track[]).map((tr) => ({ key: `${co}-${tr}`, title: `${COURSES[co].label} ${TRACKS[tr]}`, course: co, track: tr })),
  ).filter((c) => everyone.some((a) => a.course === c.course && a.track === c.track)).map(async (c) => {
    const days = (await classDaysOf({ cohort, course: c.course, track: c.track })).filter((x) => !holidays[x]);
    const students = everyone.filter((a) => a.course === c.course && a.track === c.track).sort((a, b) => a.name.localeCompare(b.name, "ko"));
    return { ...c, days, students };
  }));
  const current = classTabs.find((c) => c.key === sp.b) ?? classTabs[0];
  // 날짜는 수업이 있는 날만 골라요 (어느 반이든 수업이 있는 날). 기본: 오늘, 오늘 수업이 없으면 가장 최근 수업일
  const allDays = [...new Set(classTabs.flatMap((c) => c.days))].sort();
  const d = allDays.includes(sp.d ?? "") ? sp.d! : allDays.filter((x) => x <= today).at(-1) ?? allDays[0] ?? today;
  const prev = allDays.filter((x) => x < d).at(-1);
  const next = allDays.filter((x) => x > d && x <= today).at(0);
  // 학생마다 출석·숙제 요약 (검색 결과·관리 필요 학생에 써요)
  const summaryOf = new Map<string, WatchSummary>();
  for (const c of classTabs) for (const a of c.students) {
    summaryOf.set(a.id, watchSummary(studentDays(c.days, a.created_at), attendance.filter((x) => x.app_id === a.id), homework.filter((x) => x.app_id === a.id).map((x) => x.day), today));
  }
  const q = (sp.q ?? "").replace(/\s/g, "");
  const found = q ? everyone.filter((a) => `${a.name}${a.depositor}`.replace(/\s/g, "").includes(q)).sort((a, b) => a.name.localeCompare(b.name, "ko")) : [];
  // 관리 필요 학생: 카테고리 × 반 × 시간대로 나눠 봐요 (각 칩에 인원수)
  const wc: WatchCategory = isWatchCategory(sp.wc) ? sp.wc : "all";
  const wb = classTabs.some((c) => c.key === sp.wb) ? sp.wb! : "all";
  const wt = sp.wt && isTimeSlot(sp.wt) ? sp.wt : "all";
  const flagged = everyone.map((a) => ({ a, s: summaryOf.get(a.id)! })).filter((x) => x.s && x.s.reasons.length > 0);
  const inClass = (x: { a: Application }, b = wb) => b === "all" || `${x.a.course}-${x.a.track}` === b;
  const inSlot = (x: { a: Application }, t2 = wt) => t2 === "all" || x.a.slot === t2;
  const inCat = (x: { s: WatchSummary }, c: WatchCategory = wc) => WATCH_CATEGORIES[c].test(x.s);
  const watch = flagged.filter((x) => inCat(x) && inClass(x) && inSlot(x)).sort((x, y) => WATCH_CATEGORIES[wc].rank(y.s) - WATCH_CATEGORIES[wc].rank(x.s));
  const wLink = (patch: { wc?: string; wb?: string; wt?: string }) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ wc, wb, wt, ...patch })) if (v !== "all") p.set(k, v);
    return `/admin/stamps?${p}#watch`;
  };
  const classTitle = (a: Application) => `${COURSES[a.course].label} ${TRACKS[a.track]}`;
  const studentCard = (a: Application, s: WatchSummary | undefined) => (
    <Link key={a.id} href={`/admin/students/${a.id}`} className="block rounded-2xl bg-white p-3 ring-1 ring-sky-main transition hover:ring-2 hover:ring-sky-deep">
      <p className="flex flex-wrap items-baseline gap-x-2">
        <b className="text-lg text-sky-ink">{a.name}</b>
        <span className="text-xs text-slate-500">{classTitle(a)} · {a.slot ? TIME_SLOTS[a.slot] : "시간 미정"} · {KINDS[a.kind].short}</span>
      </p>
      {s && (
        <p className="mt-1 text-sm text-slate-600">
          출석 <b className="text-sky-deep">{s.attended}/{s.past}</b>{s.late ? ` (지각 ${s.late})` : ""} · 결석 <b className={s.absent >= WATCH_RULES.absent ? "text-red-500" : ""}>{s.absent}</b> · 숙제 <b className="text-amber-600">{s.hwDue - s.hwMissing}/{s.hwDue}</b>
        </p>
      )}
      {s && s.reasons.length > 0 && <p className="mt-1.5 flex flex-wrap gap-1">{s.reasons.map((r) => <span key={r} className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-bold text-red-600">{r}</span>)}</p>}
      <p className="mt-1 text-xs text-sky-deep">전체 기록 보기 →</p>
    </Link>
  );
  const slotsOf = (students: Application[]): SlotKey[] => [...monthSlots.filter((sl) => !isVacation(cohort) || students.some((a) => a.slot === sl)), ...(students.some((a) => !a.slot) ? [null] : [])]; // 방학 달은 그 반에 학생이 있는 시간대만

  // 일괄 붙이기 (기존 기능)
  const bulkApps = everyone.filter((a) => (t === "all" ? true : a.slot === t)).sort((a, b) => a.name.localeCompare(b.name, "ko"));
  const bulkGroups = classTabs.map((c) => ({ key: c.key, title: c.title, items: bulkApps.filter((a) => a.course === c.course && a.track === c.track) })).filter((g) => g.items.length > 0);

  // 풀이 요청: 그날 숙제 글(반별)에 번호가 있으면 반 · 오전/저녁마다 번호별 인원
  const solveReqs = await listHomeworkRequests(cohort, d).catch(() => []);
  const solveAsk = (["start", "solve"] as const).flatMap((c) => {
    const post = hwPosts.find((x) => x.day === d && x.course === c);
    const items = post ? requestItems(post.body, "all") : [];
    if (items.length === 0) return [];
    const mine = solveReqs.filter((r) => r.course === c);
    const slotOf = new Map(everyone.map((a) => [a.id, a.slot ?? null] as const));
    const nameOf = new Map(everyone.map((a) => [a.id, a.name] as const));
    return monthSlots.map((sl) => [sl, TIME_SLOTS[sl]] as const).map(([sl, name]) => {
      const rows = mine.filter((r) => slotOf.get(r.app_id) === sl);
      const picks = rows.map((r) => r.picks);
      // 번호마다 누른 학생 (이름순)
      const who = (key: string, no: number) => rows.filter((r) => (r.picks[key] ?? []).includes(no)).map((r) => ({ id: r.app_id, name: nameOf.get(r.app_id) ?? "?" })).sort((a, b) => a.name.localeCompare(b.name, "ko"));
      return { sl, course: c, label: `${COURSES[c].label} · ${name}`, people: picks.filter((p) => Object.values(p).some((v) => v.length)).length, items: tallyRequests(items, picks).map((it) => ({ ...it, rows: it.rows.map((r) => ({ ...r, who: who(it.key, r.no) })) })) };
    });
  });
  // 그날 보드는 탭으로 (2026-12-16 Vella: 모든 반·시간대가 한꺼번에 펼쳐지면 정신없어요 · 학생이 늘어도 한 번에 한 묶음만) — 시간대 탭 → 반 탭
  const boardGroups = classTabs.filter((c) => c.days.includes(d)).flatMap((c) => slotsOf(c.students).map((sl) => {
    const group = c.students.filter((a) => (a.slot ?? null) === sl && (studentStartDay(c.days, a.created_at) ?? "9999") <= d);
    return { course: c.course, sl, total: group.length, came: group.filter((a) => rec(a.id, d)).length, did: group.filter((a) => hw(a.id, d)).length };
  })).filter((g) => g.total > 0);
  const slotKey = (sl: SlotKey) => sl ?? "none";
  const boardSlots: string[] = [...new Set(boardGroups.map((g) => slotKey(g.sl)))];
  const kstHour = new Date(Date.now() + 9 * 3600 * 1000).getUTCHours();
  const nowSlot = kstHour < 13 ? "am" : kstHour < 17 && boardSlots.includes("af") ? "af" : kstHour < 17 ? "am" : "pm"; // 오늘이면 지금 수업하는 시간대가 먼저
  const bSlot = boardSlots.includes(sp.bs ?? "") ? sp.bs! : d === today && boardSlots.includes(nowSlot) ? nowSlot : boardSlots[0] ?? "am";
  const boardCourses = (Object.keys(COURSES) as CourseId[]).filter((co) => boardGroups.some((g) => slotKey(g.sl) === bSlot && g.course === co));
  const bCourse = boardCourses.includes(sp.bc as CourseId) ? (sp.bc as CourseId) : "";
  const boardSum = (f: (g: (typeof boardGroups)[number]) => boolean) => boardGroups.filter(f).reduce((n, g) => ({ total: n.total + g.total, came: n.came + g.came, did: n.did + g.did }), { total: 0, came: 0, did: 0 });
  const boardHref = (bs: string, bc: string, day = d) => `/admin/stamps?d=${day}&bs=${bs}${bc ? `&bc=${bc}` : ""}&b=${current?.key ?? ""}#board`;
  // 그날 교차수강으로 오는 학생: 맨 위에 시간대별로 따로 모아요 (2026-12-31 Vella). 이름 옆 = 원래 시간대, 출석하면 초록
  const byApp = new Map(everyone.map((a) => [a.id, a] as const));
  const crossing = (await listCross(cohort, d).catch(() => [])).filter((m) => m.day === d).flatMap((m) => { const a = byApp.get(m.app_id); return a ? [{ a, to: m.slot }] : []; })
    .sort((x, y) => x.a.name.localeCompare(y.a.name, "ko"));
  const crossHere = crossing.filter((x) => x.a.kind !== "online"), crossOnline = crossing.length - crossHere.length;
  return (
    <div className="space-y-6 pt-8">
      <AdminTabs active="stamps" />
      <TodayBoard books={false} part="top" />

      {/* 화면 정리 (2026-12-16 Vella: 관리 화면이 복잡해요 → 매일 쓰는 것은 위, 가끔 쓰는 것은 접어서 아래). 바로가기 줄 */}
      <nav className="flex flex-wrap gap-2 text-sm" aria-label="이 화면 바로가기">
        <a href="#hw-post" className="rounded-full bg-white px-3 py-1.5 font-bold text-sky-ink shadow-sm">숙제 올리기</a>
        <Link href="/admin/homework" className="rounded-full bg-white px-3 py-1.5 font-bold text-sky-ink shadow-sm">숙제 사진 검사</Link>
        <Link href={`/admin/recordings?d=${d}`} className="rounded-full bg-white px-3 py-1.5 font-bold text-sky-ink shadow-sm">녹음 숙제 듣기</Link>
        <a href="#board" className="rounded-full bg-white px-3 py-1.5 font-bold text-sky-ink shadow-sm">반별 출석 · 숙제</a>
        <a href="#watch" className={`rounded-full px-3 py-1.5 font-bold shadow-sm ${flagged.length ? "bg-red-50 text-red-600" : "bg-white text-slate-400"}`}>관리 필요 {flagged.length}명</a>
        <a href="#gift" className="rounded-full bg-white px-3 py-1.5 font-bold text-slate-500 shadow-sm">선물</a>
        <a href="#more" className="rounded-full bg-white px-3 py-1.5 font-bold text-slate-500 shadow-sm">학생 찾기 · 출결표</a>
      </nav>

      {/* ── 그날 수업 보드: 반·시간대마다 누가 왔고 누가 숙제를 냈는지 ── */}
      <section id="board" className="scroll-mt-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {prev ? <a href={boardHref(bSlot, bCourse, prev)} className="btn-ghost gap-1 !px-3 !py-2 text-sm"><Icon name="chevronLeft" size={14} />{dayLabel(prev)}</a> : <span className="w-16" />}
            <h2 className="font-jua text-2xl text-sky-ink">{specialDay(d)} 수업 {d === today && <span className="text-base text-sky-deep">· 오늘</span>}</h2>
            {next ? <a href={boardHref(bSlot, bCourse, next)} className="btn-ghost gap-1 !px-3 !py-2 text-sm">{dayLabel(next)}<Icon name="chevronRight" size={14} /></a> : null}
          </div>
          {d !== allDays.filter((x) => x <= today).at(-1) && <a href="/admin/stamps" className="text-sm text-sky-deep underline">최근 수업일로</a>}
        </div>
        {crossing.length > 0 && (
          <div className="space-y-2.5 rounded-3xl border-2 border-sky-main bg-white p-4 shadow-sm">
            <p className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-jua text-lg text-sky-ink">{d === today ? "오늘" : specialDay(d)} 교차수강 {crossHere.length}명</span>
              <span className="text-xs text-slate-500">{crossOnline > 0 ? `불라방 ${crossOnline}명은 따로 · ` : ""}<Link href={`/admin/cross?c=${cohort}&d=${d}`} className="underline underline-offset-2">자리 보기</Link></span>
            </p>
            {monthSlots.map((sl) => { const list = crossHere.filter((x) => x.to === sl); return list.length > 0 && (
              <div key={sl} className="flex items-start gap-3">
                <span className="w-24 shrink-0 rounded-xl bg-sky-deep py-1.5 text-center text-sm font-bold text-white">{TIME_SLOTS[sl]} {list.length}</span>
                <span className="flex min-w-0 flex-1 flex-wrap gap-1.5">
                  {list.map(({ a }) => { const came = !!rec(a.id, d); return (
                    <Link key={a.id} href={`/admin/students/${a.id}`} className={`rounded-xl px-2.5 py-1.5 text-sm font-bold ${came ? "bg-emerald-100 text-emerald-800" : "bg-sky-soft text-sky-ink"}`}>{a.name} <span className="text-xs font-normal opacity-75">{came ? "출석" : `원래 ${a.slot ? TIME_SLOTS[a.slot].replace("반", "") : "미정"}`}</span></Link>
                  ); })}
                </span>
              </div>
            ); })}
          </div>
        )}
        {boardSlots.length > 0 && (
          <div className="space-y-2 rounded-3xl bg-white p-3 shadow-sm">
            {/* 시간대 탭: 큰 탭 · 출석 숫자 */}
            <div className="flex flex-wrap gap-2">
              {boardSlots.map((k) => { const n = boardSum((g) => slotKey(g.sl) === k); const sl = (k === "none" ? null : k) as SlotKey; return (
                <a key={k} href={boardHref(k, "")} aria-current={k === bSlot ? "page" : undefined} className={`flex min-w-[8.5rem] flex-1 items-center justify-between gap-2 rounded-2xl px-4 py-2.5 ${k === bSlot ? "bg-sky-deep text-white" : "bg-sky-soft text-sky-ink"}`}>
                  <span className="inline-flex items-center gap-1 font-jua text-lg"><Icon name={slotIcon(sl)} size={20} />{SLOT_NAME(sl)}</span>
                  <span className="text-right text-xs leading-tight"><b className="text-sm">{n.total}명</b><br />출석 {n.came} · 숙제 {n.did}</span>
                </a>
              ); })}
            </div>
            {/* 반 탭 */}
            {boardCourses.length > 1 && (
              <div className="flex flex-wrap gap-1.5 text-sm">
                {(["", ...boardCourses] as ("" | CourseId)[]).map((co) => { const n = boardSum((g) => slotKey(g.sl) === bSlot && (!co || g.course === co)); return (
                  <a key={co || "all"} href={boardHref(bSlot, co)} aria-current={co === bCourse ? "page" : undefined} className={`rounded-full px-3.5 py-1.5 font-bold ${co === bCourse ? "bg-sky-ink text-white" : "bg-slate-100 text-slate-600"}`}>{co ? COURSES[co].label : "전체"} <span className="font-normal opacity-80">{n.came}/{n.total}</span></a>
                ); })}
              </div>
            )}
          </div>
        )}
        {/* 그날 숙제 글 (반별): 학생 스티커판에서 이 날짜를 누르면 보여요. 속성반은 두 글 모두 봐요. */}
        <details id="hw-post" className="scroll-mt-4 rounded-3xl bg-white p-4 shadow-sm" open={hwPosts.filter((x) => x.day === d && (x.body || x.photos?.length)).length === 0 && d <= today}>
          <summary className="cursor-pointer font-jua text-lg text-sky-ink">{specialDay(d)} 숙제 올리기 <span className="font-body text-sm font-normal text-slate-500">· {(["start", "solve"] as const).map((c) => `${COURSES[c].label} ${hwPosts.some((x) => x.day === d && x.course === c && (x.body || x.photos?.length)) ? "올림" : "아직"}`).join(" · ")}</span></summary>
          <CloseOnSubmitForm action={saveHomeworkPosts} className="mt-3 grid gap-3 lg:grid-cols-2">
            <input type="hidden" name="cohort" value={cohort} />
            <input type="hidden" name="day" value={d} />
            {(["start", "solve"] as const).map((c) => (
              <label key={c} className="block">
                <span className="label">{COURSES[c].label} 숙제</span>
                <textarea name={`body_${c}`} rows={9} defaultValue={hwPosts.find((x) => x.day === d && x.course === c)?.body ?? ""} placeholder={"RC\n1. 개념집 진도 복습\n별표 위주 필기는 반드시 암기!\n2. 문제집 5p 풀기\n\nLC\n1. 영어발음 뽀개기\n필기 위주 복습"} className="input font-body" />
                <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <PostPhotoUpload cohort={cohort} course={c} day={d} count={hwPosts.find((x) => x.day === d && x.course === c)?.photos?.length ?? 0} />
                  {(hwPosts.find((x) => x.day === d && x.course === c)?.photos ?? []).map((path, n) => (
                    <span key={path} className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-1 text-xs ring-1 ring-sky-main/50">
                      <a href={`/admin/photo?p=${encodeURIComponent(path)}`} target="_blank" rel="noreferrer" className="font-bold text-sky-deep underline">사진 {n + 1}</a>
                      <button formAction={removeHomeworkPostPhoto.bind(null, cohort, c, d, path)} className="text-slate-400 hover:text-red-500" aria-label={`사진 ${n + 1} 빼기`}>빼기</button>
                    </span>
                  ))}
                </span>
              </label>
            ))}
            {(["start", "solve"] as const).map((c) => (
              <label key={`answer-${c}`} className="block">
                <span className="label">{COURSES[c].label} 답안 확인 링크 <span className="font-normal text-slate-400">(블로그 글 주소 · {cohortLabel(cohort)} 내내 보여요)</span></span>
                <input type="url" name={`answer_${c}`} defaultValue={answerUrls[c]} placeholder="https://blog.naver.com/vella_toeic/…" className="input" />
              </label>
            ))}
            <details className="rounded-2xl bg-sky-soft/60 p-3 lg:col-span-2" open={oldIds.length > 0 && !oldAnswerUrl}>
              <summary className="cursor-pointer text-sm font-bold text-sky-ink">이전 교재를 받은 학생 {oldIds.length}명 <span className="font-normal text-slate-500">· 문풀반 RC · 단어 테스트 답안만 따로 보여줘요</span></summary>
              {oldIds.length > 0 && !oldAnswerUrl && <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-sm font-bold text-amber-700">이전 교재 단어 테스트 답안 링크를 넣어 주세요. 아직 학생에게 안 보여요.</p>}
              <label className="mt-2 block">
                <span className="label">이전 교재 단어 테스트 답안 링크 <span className="font-normal text-slate-400">(아래 체크한 학생에게만 보여요)</span></span>
                <input type="url" name="old_answer" defaultValue={oldAnswerUrl} placeholder="https://blog.naver.com/vella_toeic/…" className="input" />
              </label>
              <p className="label mt-2">이전 교재를 보낸 학생 체크 <span className="font-normal text-slate-400">({cohortLabel(cohort)} 불라방 · 문풀반·속성반 {oldPick.length}명)</span></p>
              <div className="mt-1 flex max-h-56 flex-wrap gap-1.5 overflow-y-auto">
                {oldPick.length === 0 && <p className="text-sm text-slate-400">아직 학생이 없어요</p>}
                {oldPick.map((a) => (
                  <label key={a.id} className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-sm ring-1 ring-sky-main/50">
                    <input type="checkbox" name="old_ids" value={a.id} defaultChecked={oldIds.includes(a.id)} />
                    <b className="text-sky-ink">{a.name}</b><span className="text-xs text-slate-500">{COURSES[a.course].label} · {a.pickup === "delivery" ? "택배" : "데스크"}</span>
                  </label>
                ))}
              </div>
            </details>
            <div className="lg:col-span-2">
              <button className="btn w-full !py-3">숙제 저장</button>
              <p className="mt-1.5 text-xs text-slate-500">카페에 쓰던 글을 그대로 붙여 넣으면 돼요: 'RC' / 'LC'만 쓴 줄은 과목 제목, '1. …'로 시작하는 줄은 숙제 항목, 그 아래 줄은 설명으로 보여요. RC·LC 단과 학생은 자기 과목만 봐요. 글에 주소(https://…)를 쓰면 버튼으로 바뀌고, '답안 확인 링크'를 넣으면 학생 숙제 칸에 [답안 확인] 버튼이 항상 보여요. 사진은 고르면 바로 붙어요(글은 [숙제 저장]). 학생은 강의실 스티커판에서 이 날짜를 누르면 숙제를 보고 사진으로 내요. 속성반은 두 반 숙제를 모두 봐요. 비워서 저장하면 숙제 글이 사라져요.</p>
            </div>
          </CloseOnSubmitForm>
        </details>
        {/* 풀이 듣고 싶은 문제 (SQL 68): 그날 숙제 글의 번호별 요청 인원 — 반 · 오전/저녁으로 나눠, 번호 순서 */}
        {solveAsk.length > 0 && (
          <section className="rounded-3xl bg-white p-4 shadow-sm">
            <h2 className="font-jua text-lg text-sky-ink">풀이 요청 <span className="font-body text-sm font-normal text-slate-500">· {specialDay(d)} 숙제 · 학생이 누른 번호 (번호 순서 · 3명 이상은 진하게)</span></h2>
            <div className="mt-2 grid gap-3 lg:grid-cols-2">
              {solveAsk.filter((g) => g.sl === bSlot && (!bCourse || bCourse === "intensive" || g.course === bCourse)).map((g) => (
                <div key={g.label} className="rounded-2xl bg-sky-soft/60 p-3">
                  <p className="font-bold text-sky-ink">{g.label} <span className="text-sm font-normal text-slate-500">· {g.people}명 요청</span></p>
                  {g.items.map((it) => (
                    <div key={it.key} className="mt-2">
                      <p className="text-sm font-bold text-slate-600">{it.key}</p>
                      {it.rows.length === 0 ? <p className="text-sm text-slate-400">아직 요청이 없어요</p> : (
                        <p className="mt-1 flex flex-wrap gap-1.5">
                          {it.rows.map((r) => <span key={r.no} className={`rounded-full px-2.5 py-1 text-sm ${r.count >= 3 ? "bg-sky-deep text-white" : "bg-white text-sky-ink ring-1 ring-sky-main"}`}><b>{r.no}번</b> <span className="text-xs font-normal opacity-60">{r.count}명</span></span>)}
                        </p>
                      )}
                      {it.rows.length > 0 && (
                        <details className="mt-1.5">
                          <summary className="cursor-pointer text-xs text-sky-deep underline underline-offset-2">누가 눌렀는지 보기</summary>
                          <ul className="mt-1 space-y-1 text-sm">
                            {it.rows.map((r) => (
                              <li key={r.no} className="flex gap-2">
                                <span className="w-12 shrink-0 font-bold text-sky-ink">{r.no}번</span>
                                <span className="min-w-0 text-slate-600">{r.who.map((w, i) => <span key={w.id}>{i > 0 && ", "}<Link href={`/admin/students/${w.id}`} className="underline decoration-sky-main underline-offset-2">{w.name}</Link></span>)}</span>
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </section>
        )}
        <Link href="/admin/study" className="flex items-center justify-between gap-3 rounded-3xl bg-white px-5 py-4 shadow-sm">
          <span><b className="block font-jua text-lg text-sky-ink">문풀반 스터디 인증</b><span className="text-sm text-slate-500">스터디 사진 · 막힌 문제 번호 · 안 올린 학생</span></span>
          <span className="shrink-0 font-bold text-sky-deep">보기 →</span>
        </Link>
        <Link href={`/admin/homework?d=${d}`} className="flex items-center justify-between gap-3 rounded-3xl bg-white px-5 py-4 shadow-sm">
          <span><b className="block font-jua text-lg text-sky-ink">숙제 사진 검사</b><span className="text-sm text-slate-500">학생이 낸 사진을 한 장씩 넘겨 보고, 사진을 눌러 코멘트를 달아요</span></span>
          <span className="shrink-0 font-bold text-sky-deep">{homework.filter((h) => h.day === d && (h.photos?.length ?? 0) > 0).length}명 제출 →</span>
        </Link>
        <p className="text-xs text-slate-500">시간대 탭 → 반 탭을 골라 한 묶음씩 봐요(풀이 요청도 같은 탭을 따라가요). [이름 보기]를 눌러 이름을 누르면 출석 처리돼요 (한 번 더 누르면 ◐ 지각, 또 누르면 결석). 학생별 스티커판·숙제 현황은 <Link href="/admin/students" className="font-bold text-sky-deep underline">학생 명단</Link>에서 이름을 눌러 보세요.</p>
        <div className="grid gap-4 lg:grid-cols-2">
          {classTabs.filter((c) => c.days.includes(d) && (!bCourse || c.course === bCourse)).flatMap((c) => slotsOf(c.students).filter((sl) => slotKey(sl) === bSlot).map((sl) => {
            // 중간 등록생은 첫 수업일 전 날짜 보드에 나오지 않아요
            const group = c.students.filter((a) => (a.slot ?? null) === sl && (studentStartDay(c.days, a.created_at) ?? "9999") <= d);
            if (group.length === 0) return null;
            const came = group.filter((a) => rec(a.id, d));
            const notYet = group.filter((a) => !rec(a.id, d));
            const did = group.filter((a) => hw(a.id, d));
            const notDid = group.filter((a) => !hw(a.id, d));
            const chip = (a: Application, kind: "in" | "out") => {
              const r = rec(a.id, d);
              return (
                <form key={a.id} action={cycleAttendance} className="inline" data-name={a.name}>
                  <input type="hidden" name="id" value={a.id} />
                  <input type="hidden" name="day" value={d} />
                  <button title={kind === "in" ? "누르면 지각/결석으로 바꿔요" : "누르면 출석 처리돼요"}
                    className={`rounded-full px-3 py-1.5 text-sm font-bold ${kind === "out" ? "bg-white text-slate-500 ring-1 ring-slate-200" : r?.late ? "bg-amber-100 text-amber-700" : "bg-sky-deep text-white"}`}>
                    {kind === "in" && (r?.late ? "◐ " : "● ")}{a.name}<span className="ml-1 text-[10px] font-normal opacity-70">{KINDS[a.kind].short}</span>
                  </button>
                </form>
              );
            };
            return (
              <article key={c.key + sl} className="card space-y-3 !p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="font-jua text-lg text-sky-ink">{c.title} · <Icon name={slotIcon(sl)} size={20} className="mr-0.5" />{SLOT_NAME(sl)}</p>
                  <p className="shrink-0 text-sm text-slate-500">{group.length}명</p>
                </div>
                <CardSearch count={group.length} />
                <div>
                  <p className="mb-1.5 text-sm font-bold text-sky-ink"><Icon name="cloud" size={18} className="mr-1" />출석 {came.length} / {group.length}{came.some((a) => rec(a.id, d)?.late) ? ` · 지각 ${came.filter((a) => rec(a.id, d)?.late).length}` : ""}</p>
                  {/* 온 학생이 위주 (2026-12-16 Vella: 안 온 학생을 보여줄 필요는 없어요) — 출석한 이름이 먼저, 아직 안 온 학생은 접힌 한 줄(눌러서 출석 처리할 때만 펼쳐요) */}
                  {came.length > 0 && (
                    <details className="group" open={came.length <= 40}>
                      <summary className="cursor-pointer list-none text-xs text-slate-500 [&::-webkit-details-marker]:hidden">출석한 {came.length}명 <span className="text-sky-deep group-open:hidden">이름 보기</span><span className="hidden group-open:inline">· 이름을 누르면 지각 → 결석</span></summary>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">{came.map((a) => chip(a, "in"))}</div>
                    </details>
                  )}
                  {notYet.length > 0 && (
                    <details className="group mt-1.5">
                      <summary className="cursor-pointer list-none text-xs text-slate-400 [&::-webkit-details-marker]:hidden">{came.length === 0 && d >= today ? "수업 전" : "출석 기록 없음"} {notYet.length}명 <span className="text-sky-deep group-open:hidden">· 직접 출석 처리하기</span></summary>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">{notYet.map((a) => chip(a, "out"))}</div>
                    </details>
                  )}
                </div>
                <div className="border-t border-sky-soft pt-2">
                  <p className="mb-1.5 text-sm font-bold text-amber-600"><Icon name="star" size={18} className="mr-1" />숙제 {did.length} / {group.length}</p>
                  <details className="group">
                  <summary className="cursor-pointer list-none text-xs text-slate-500 [&::-webkit-details-marker]:hidden">낸 학생 {did.length}명 <span className="text-sky-deep group-open:hidden">이름 보기 · 사진 보기 · 별 붙이기</span></summary>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {[...did, ...notDid].map((a) => {
                      const h = hw(a.id, d);
                      const star = !!h && isHomeworkStickerEligible(d, h.created_at);
                      return (
                        <form key={a.id} action={cycleHomework} className="inline" data-name={a.name}>
                          <input type="hidden" name="id" value={a.id} />
                          <input type="hidden" name="day" value={d} />
                          <button className={`rounded-full px-3 py-1.5 text-sm font-bold ${star ? "bg-amber-100 text-amber-700" : h ? "bg-amber-50 text-amber-600 ring-1 ring-amber-200" : "bg-white text-slate-400 ring-1 ring-slate-200"}`}>
                            {star ? <Icon name="star" size={16} className="mr-0.5" /> : h ? "✓ " : ""}{a.name}
                          </button>
                          {(h?.photos ?? []).map((path, n) => <a key={path} href={`/admin/photo?p=${encodeURIComponent(path)}`} target="_blank" rel="noreferrer" title={`${a.name} 숙제 사진 ${n + 1}`} className="ml-0.5 inline-grid h-6 w-6 place-items-center rounded-full bg-sky-soft text-[11px] font-bold text-sky-deep hover:bg-sky-main">{n + 1}</a>)}
                        </form>
                      );
                    })}
                  </div>
                  </details>
                </div>
              </article>
            );
          }))}
        </div>
        {classTabs.every((c) => !c.days.includes(d)) && <p className="card text-center text-slate-500">이 날은 수업이 없어요.</p>}
      </section>

      {/* 관리 필요 학생은 아래 #watch (접힌 채 · 숫자는 위 바로가기와 '오늘 한눈에'에) */}

      {/* 스티커판 완성 선물: 종강 7일 전부터(또는 선물 기수·검색을 고르면) 펼쳐 둬요. 그 전에는 접힌 한 줄 */}
      <details id="gift" className="group scroll-mt-4" open={!!sp.gc || !!sp.gq || (!!allDays.at(-1) && today >= shiftDays(allDays.at(-1)!, -7))}>
        <summary className="card flex cursor-pointer list-none items-center justify-between !p-4 font-jua text-lg text-sky-ink [&::-webkit-details-marker]:hidden">
          <span className="inline-flex items-center gap-1"><Icon name="gift" size={24} />스티커판 완성 선물</span>
          <span className="font-body text-xs font-normal text-slate-400"><span className="group-open:hidden">펼치기 · 종강 주에는 자동으로 펼쳐져요</span><span className="hidden group-open:inline">접기</span></span>
        </summary>
        <div className="mt-3"><GiftAdmin cohort={/^\d{4}-\d{2}$/.test(sp.gc ?? "") ? sp.gc! : cohort} q={sp.gq ?? ""} /></div>
      </details>

      <p id="more" className="scroll-mt-4 px-1 pt-2 text-sm font-bold text-slate-400">가끔 쓰는 것 (눌러서 펼쳐요) · 출석 QR 인쇄는 위 [QR 출석] 탭에 있어요</p>

      {/* ── 학생 검색 ── */}
      <details className="card !p-4" open={!!q}>
        <summary className="font-jua cursor-pointer text-lg text-sky-ink"><Icon name="search" size={24} className="mr-1" />학생 찾기 <span className="font-body text-xs font-normal text-slate-400">· 이름으로 출석·숙제 요약 보기</span></summary>
        <form className="mt-3 flex items-center gap-2">
          <input name="q" defaultValue={sp.q ?? ""} placeholder="이름 입력" className="input !w-44 !py-2" autoComplete="off" />
          <button className="btn !py-2 !text-sm">검색</button>
          {q && <a href="/admin/stamps" className="text-sm text-slate-400 underline">지우기</a>}
        </form>
        {q && (found.length === 0
          ? <p className="text-sm text-slate-500">&apos;{sp.q}&apos; 학생을 찾지 못했어요. (이번 기수 납부 완료 학생만 찾아요)</p>
          : <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{found.map((a) => studentCard(a, summaryOf.get(a.id)))}</div>)}
      </details>

      {/* ── 월간 출결표 (필요할 때만 펼쳐요) ── */}
      <details className="card !p-4">
        <summary className="font-jua cursor-pointer text-lg text-sky-ink"><Icon name="calendar" size={24} className="mr-1" />반별 월간 출결표 · 학생별 기록</summary>
        <div className="mt-3 space-y-3">
          <div className="flex flex-wrap gap-2">
            {classTabs.map((c) => (
              <a key={c.key} href={`/admin/stamps?b=${c.key}&d=${d}&t=${t}#month`} className={`rounded-full px-4 py-2 text-sm font-bold ${c.key === current?.key ? "bg-sky-deep text-white" : "bg-sky-soft text-sky-ink"}`}>{c.title}</a>
            ))}
          </div>
          <div id="month">
      {!current ? <p className="card text-center text-slate-500">납부 완료된 수강생이 아직 없어요.</p> : (
        <div className="grid gap-4 lg:grid-cols-2">
          {slotsOf(current.students).map((sl) => {
            const group = current.students.filter((a) => (a.slot ?? null) === sl);
            return (
              <section key={String(sl)} className="card overflow-x-auto !p-4">
                <h3 className="font-jua text-xl text-sky-ink">{cohortLabel(cohort)} {current.title} · <Icon name={slotIcon(sl)} size={20} className="mr-0.5" />{SLOT_NAME(sl)} <span className="text-sm text-slate-400">· {group.length}명 · 수업 {current.days.length}회</span></h3>
                <p className="mt-1 text-xs text-slate-500">● 출석 · ◐ 지각 · <span className="text-red-400">·</span> 결석 · 빈칸 = 아직 안 온 날 · 칸을 누르면 출석 → 지각 → 결석 순서로 바뀌어요 · 이름을 누르면 학생별 기록</p>
                {group.length === 0 ? <p className="mt-3 text-sm text-slate-400">학생이 없어요.</p> : (
                  <table className="mt-3 min-w-full text-center text-sm">
                    <thead>
                      <tr className="border-b border-sky-main text-slate-500">
                        <th className="sticky left-0 bg-white py-1.5 pr-2 text-left">이름</th>
                        {current.days.map((day) => <th key={day} className={`px-0.5 py-1.5 text-[11px] font-normal ${day === d ? "rounded bg-sky-main/50 text-sky-ink" : ""}`}>{dayLabel(day)}</th>)}
                        <th className="px-1 py-1.5 text-xs">출석</th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.map((a) => {
                        const cnt = current.days.filter((day) => rec(a.id, day)).length;
                        const absentCnt = current.days.filter((day) => day < today && !rec(a.id, day)).length;
                        return (
                          <tr key={a.id} className="border-b border-sky-soft">
                            <td className={`sticky left-0 whitespace-nowrap bg-white py-1 pr-2 text-left ${absentCnt >= 3 ? "font-bold text-red-500" : ""}`}>
                              <Link href={`/admin/students/${a.id}`} className="underline decoration-sky-main underline-offset-2">{a.name}</Link>
                              <span className="ml-1 text-[11px] text-slate-400">{KINDS[a.kind].short}</span>
                            </td>
                            {current.days.map((day) => {
                              const m = mark(rec(a.id, day), day, today);
                              return (
                                <td key={day} className={`px-0.5 ${day === d ? "bg-sky-soft" : ""}`}>
                                  {day > today ? <span className="inline-block h-7 w-6" /> : (
                                    <form action={cycleAttendance}>
                                      <input type="hidden" name="id" value={a.id} />
                                      <input type="hidden" name="day" value={day} />
                                      <button title={`${a.name} ${dayLabel(day)} ${m.label} — 누르면 바뀌어요`} className={`h-7 w-6 rounded font-bold hover:bg-sky-soft ${m.t ? m.cls : "text-slate-200"}`}>{m.t || "○"}</button>
                                    </form>
                                  )}
                                </td>
                              );
                            })}
                            <td className="px-1 font-bold text-sky-deep">{cnt}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </section>
            );
          })}
        </div>
      )}

          </div>
        </div>
      </details>

      <details className="card !p-4">
        <summary className="font-jua cursor-pointer text-lg text-sky-ink"><Icon name="pin" size={24} className="mr-1" />스티커 일괄 붙이기 (QR이 안 됐던 날)</summary>
      <form action={bulkStamp} className="mt-3 space-y-3">
        <div>
          <p className="font-jua text-xl text-sky-ink">스티커 일괄 붙이기</p>
          <p className="text-sm text-slate-500">QR이 안 됐던 날처럼 여러 학생에게 한 번에 출석(+숙제) 스티커를 붙여요. 이미 붙은 스티커는 그대로예요.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-bold text-slate-500">수강 시간</span>
          {SLOT_FILTERS.map(([v, label]) => (
            <a key={v} href={`/admin/stamps?b=${current?.key ?? ""}&d=${d}&t=${v}`} className={`rounded-full px-3 py-1.5 font-bold ${t === v ? "bg-sky-deep text-white" : "bg-sky-soft text-sky-ink"}`}>{label}</a>
          ))}
        </div>
        {bulkGroups.length === 0 ? <p className="text-sm text-slate-500">해당하는 납부 완료 학생이 없어요.</p> : (
          <>
            <label className="flex items-center gap-2 text-sm font-bold text-sky-ink"><SelectAll group="*" /> 아래 {bulkApps.length}명 전체 선택</label>
            <div className="grid gap-3 sm:grid-cols-2">
              {bulkGroups.map((g) => (
                <div key={g.key} className="rounded-2xl bg-sky-soft p-3">
                  <label className="flex items-center gap-2 font-jua text-sky-ink"><SelectAll group={g.key} /> {g.title} · {g.items.length}명</label>
                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm">
                    {g.items.map((a) => (
                      <label key={a.id} className="flex items-center gap-1">
                        <input type="checkbox" name="ids" value={a.id} data-group={g.key} className="h-4 w-4 accent-sky-deep" />
                        {a.name}<span className="text-[11px] text-slate-400">{KINDS[a.kind].short}{a.slot ? ` · ${TIME_SLOTS[a.slot]}` : ""}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <label><span className="label">수업 날짜</span><input type="date" name="day" defaultValue={today} max={today} required className="input !py-2" /></label>
              <button name="what" value="attendance" className="btn-ghost gap-1 !py-2.5">선택 학생 출석 <Icon name="cloud" size={18} /></button>
              <button name="what" value="both" className="btn gap-1 !py-2.5 !text-base">선택 학생 출석 <Icon name="cloud" size={18} /> + 숙제 <Icon name="star" size={18} /></button>
            </div>
          </>
        )}
      </form>

      </details>

      <form action={cleanupPhotos} className="card flex flex-wrap items-center justify-between gap-3 text-sm">
        <p className="text-slate-600">예전 기수 숙제 사진 정리 (새 숙제 인증은 카페 링크를 사용해요)</p>
        <button className="btn-ghost !py-2">지난 기수 사진 지우기</button>
      </form>
      {/* ── 관리 필요 학생 (카테고리·반·시간대로 나눠 보기) ── */}
      <details id="watch" className="card scroll-mt-4 !p-4" open={!!(sp.wc || sp.wb || sp.wt)}>
        <summary className="font-jua cursor-pointer text-lg text-sky-ink">
          <Icon name="siren" size={24} className="mr-1" />관리 필요 학생 <span className={flagged.length ? "text-red-500" : "text-slate-400"}>{flagged.length}명</span>
        </summary>
        <p className="mt-1 text-xs text-slate-500">결석 {WATCH_RULES.absent}회 이상 · 최근 {WATCH_RULES.streak}회 연속 결석 · 숙제 미제출 {WATCH_RULES.homework}회 이상. 오늘 수업과 아직 제출 기한이 남은 숙제는 세지 않아요. 고른 항목에서 심한 순서로 보여요.</p>
        {flagged.length === 0 ? <p className="mt-3 text-sm text-slate-500">지금은 없어요 <Icon name="cloud" size={18} /></p> : (
          <div className="mt-3 space-y-3">
            <div className="space-y-2 text-sm">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="w-12 shrink-0 font-bold text-slate-500">항목</span>
                {(Object.keys(WATCH_CATEGORIES) as WatchCategory[]).map((c) => (
                  <a key={c} href={wLink({ wc: c })} className={`rounded-full px-3 py-1.5 font-bold ${wc === c ? "bg-red-500 text-white" : "bg-red-50 text-red-600"}`}>
                    {WATCH_CATEGORIES[c].label} {flagged.filter((x) => inCat(x, c) && inClass(x) && inSlot(x)).length}
                  </a>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="w-12 shrink-0 font-bold text-slate-500">반</span>
                {[{ key: "all", title: "전체" }, ...classTabs].map((c) => {
                  const n = flagged.filter((x) => inCat(x) && inClass(x, c.key) && inSlot(x)).length;
                  return (
                    <a key={c.key} href={wLink({ wb: c.key })} className={`rounded-full px-3 py-1.5 font-bold ${wb === c.key ? "bg-sky-deep text-white" : n ? "bg-sky-soft text-sky-ink" : "bg-slate-50 text-slate-300"}`}>{c.title} {n}</a>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="w-12 shrink-0 font-bold text-slate-500">시간</span>
                {([["all", "전체"], ...monthSlots.map((sl) => [sl, TIME_SLOTS[sl]])] as [string, string][]).map(([v, label]) => (
                  <a key={v} href={wLink({ wt: v })} className={`rounded-full px-3 py-1.5 font-bold ${wt === v ? "bg-sky-deep text-white" : "bg-sky-soft text-sky-ink"}`}>
                    {v !== "all" && isTimeSlot(v) && <Icon name={slotIcon(v)} size={16} className="mr-0.5" />}{label} {flagged.filter((x) => inCat(x) && inClass(x) && inSlot(x, v as TimeSlot | "all")).length}
                  </a>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold text-sky-ink">{watch.length}명</p>
              <CopyText
                label={`보이는 ${watch.length}명 복사`}
                text={watch.map(({ a, s }) => [a.name, `${COURSES[a.course].label} ${TRACKS[a.track]}`, a.slot ? TIME_SLOTS[a.slot] : "", KINDS[a.kind].short, a.phone ? a.phone.replace(/(\d{3})(\d{3,4})(\d{4})/, "$1-$2-$3") : "", s.reasons.join(" · ")].join("\t")).join("\n")}
              />
            </div>
            {watch.length === 0 ? <p className="text-sm text-slate-500">이 조건에 해당하는 학생이 없어요.</p> : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead>
                    <tr className="border-b border-sky-main text-left text-xs text-slate-500">
                      <th className="py-2 pr-3">이름</th><th className="pr-3">반 · 시간</th><th className="pr-3 text-center">출석</th>
                      <th className={`pr-3 text-center ${wc === "absent" ? "text-red-500" : ""}`}>결석</th>
                      <th className={`pr-3 text-center ${wc === "streak" ? "text-red-500" : ""}`}>연속 결석</th>
                      <th className={`pr-3 text-center ${wc === "homework" ? "text-red-500" : ""}`}>숙제 미제출</th>
                      <th className="pr-3">연락처</th>
                    </tr>
                  </thead>
                  <tbody>
                    {watch.map(({ a, s }) => (
                      <tr key={a.id} className="border-b border-sky-soft">
                        <td className="whitespace-nowrap py-2 pr-3"><Link href={`/admin/students/${a.id}`} className="font-bold text-sky-ink underline decoration-sky-main underline-offset-2">{a.name}</Link></td>
                        <td className="whitespace-nowrap pr-3 text-slate-600">{COURSES[a.course].label} {TRACKS[a.track]} · {a.slot ? TIME_SLOTS[a.slot] : "미정"} <span className="text-xs text-slate-400">{KINDS[a.kind].short}</span></td>
                        <td className="pr-3 text-center text-sky-deep">{s.attended}/{s.past}</td>
                        <td className={`pr-3 text-center ${s.absent >= WATCH_RULES.absent ? "font-bold text-red-500" : "text-slate-400"}`}>{s.absent}</td>
                        <td className={`pr-3 text-center ${s.streak >= WATCH_RULES.streak ? "font-bold text-red-500" : "text-slate-400"}`}>{s.streak || "-"}</td>
                        <td className={`pr-3 text-center ${s.hwMissing >= WATCH_RULES.homework ? "font-bold text-amber-600" : "text-slate-400"}`}>{s.hwMissing}/{s.hwDue}</td>
                        <td className="whitespace-nowrap pr-3 text-slate-500">{a.phone ? a.phone.replace(/(\d{3})(\d{3,4})(\d{4})/, "$1-$2-$3") : "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </details>

      {/* 수업 요약 · 더 챙길 학생은 맨 아래 (2026-12-17 Vella) */}
      <TodayBoard books={false} part="extra" />

    </div>
  );
}
