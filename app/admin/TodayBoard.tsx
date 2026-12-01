// 관리 화면 맨 위 '오늘 한눈에' (2026-12-01 Vella): 오늘 결석 · 다음 수업에서 챙길 학생 · 가져갈 교재를 한 장에.
// 수업 기수(날짜 기준) 학생만. 숫자를 누르면 이름이 펼쳐지고, 이름을 누르면 학생 통합 화면으로 가요.
import Link from "next/link";
import { BOOKS, COURSES, TIME_SLOTS, TRACKS, dayLabel, todayKST, type BookId } from "@/lib/config";
import { listAttendance, listCohortApplications } from "@/lib/db";
import { classCohortNow } from "@/lib/classCohort";
import { classDaysOf } from "@/lib/classCalendar";
import { studentDays } from "@/lib/studentDays";
import { safe } from "@/lib/safe";
import { buildTodayBoard, type BoardStudent, type TodayBoard as Board } from "@/lib/todayBoard";

const slotName = (s: string | null) => (s === "am" || s === "pm" ? TIME_SLOTS[s] : "시간 미정");
const klass = (s: BoardStudent) => `${COURSES[s.course].label} ${TRACKS[s.track]}`;

async function load(): Promise<Board | null> {
  const today = todayKST();
  const cohort = await classCohortNow(today);
  const apps = (await listCohortApplications(cohort)).filter((a) => a.status === "pending" || a.status === "paid" || a.status === "shipped");
  if (apps.length === 0) return null;
  const dayCache = new Map<string, string[]>();
  const students: BoardStudent[] = [];
  for (const a of apps) {
    const k = `${a.course}:${a.track}`;
    if (!dayCache.has(k)) dayCache.set(k, await classDaysOf(a));
    students.push({ id: a.id, name: a.name, course: a.course, track: a.track, slot: a.slot ?? null, kind: a.kind, status: a.status, books: a.books as BookId[], pickup: a.pickup, pickup_date: a.pickup_date, days: studentDays(dayCache.get(k)!, a.created_at) });
  }
  const attended = new Set((await listAttendance(apps.map((a) => a.id), today)).filter((x) => x.day === today).map((x) => x.app_id));
  return buildTodayBoard(students, attended, today);
}

function Names({ list, empty }: { list: BoardStudent[]; empty: string }) {
  if (list.length === 0) return <p className="text-sm text-slate-400">{empty}</p>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {list.map((s) => (
        <Link key={s.id} href={`/admin/students/${s.id}`} className="rounded-full bg-white px-2.5 py-1 text-sm text-slate-700 ring-1 ring-slate-200 hover:ring-sky-deep" title={`${klass(s)} · ${slotName(s.slot)}`}>
          <b className="text-sky-ink">{s.name}</b> <span className="text-xs text-slate-400">{COURSES[s.course].label}{s.track !== "all" ? ` ${TRACKS[s.track]}` : ""}{s.kind === "online" ? " · 불라방" : ""}</span>
        </Link>
      ))}
    </div>
  );
}

export default async function TodayBoard() {
  const b = await safe("todayBoard", load, null);
  if (!b) return null;
  const absentToday = b.todayBySlot.reduce((n, x) => n + x.absent.length, 0);
  const totalToday = b.todayBySlot.reduce((n, x) => n + x.total, 0);
  const careCount = new Set([...b.care.absentToday, ...b.care.firstDay, ...b.care.unpaid].map((s) => s.id)).size;
  const bookCount = Object.values(b.bookTotal).reduce((n, x) => n + (x ?? 0), 0);
  const big = "font-jua text-4xl leading-none";
  return (
    <section aria-label="오늘 한눈에" className="grid items-start gap-3 lg:grid-cols-3">
      {/* ① 오늘 수업 */}
      <details className="group rounded-3xl bg-white p-5 shadow-sm" open={absentToday > 0 && absentToday <= 12}>
        <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
          <p className="text-sm font-bold text-slate-500">오늘 {dayLabel(b.today)} 수업</p>
          {b.hasClassToday ? (
            <p className="mt-1 flex items-baseline gap-2"><b className={`${big} ${absentToday > 0 ? "text-red-500" : "text-emerald-600"}`}>{absentToday}</b><span className="text-slate-600">명 아직 안 옴 · 출석 {totalToday - absentToday}/{totalToday}</span></p>
          ) : <p className="mt-1 font-jua text-2xl text-slate-400">수업이 없는 날</p>}
          {b.todayBySlot.length > 0 && <p className="mt-1 text-xs text-slate-500">{b.todayBySlot.map((x) => `${slotName(x.slot)} ${x.came}/${x.total}`).join(" · ")} <span className="text-sky-deep group-open:hidden">· 이름 보기</span></p>}
        </summary>
        <div className="mt-3 space-y-3 border-t border-slate-100 pt-3">
          {b.todayBySlot.map((x) => (
            <div key={String(x.slot)}>
              <p className="mb-1 text-xs font-bold text-slate-500">{slotName(x.slot)} · 안 온 학생 {x.absent.length}명</p>
              <Names list={x.absent} empty="모두 출석했어요" />
            </div>
          ))}
          <Link href="/admin/stamps" className="inline-block text-sm font-bold text-sky-deep underline underline-offset-2">출석·숙제에서 처리하기</Link>
        </div>
      </details>

      {/* ② 다음 수업에서 챙길 학생 */}
      <details className="group rounded-3xl bg-white p-5 shadow-sm" open={careCount > 0 && careCount <= 12}>
        <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
          <p className="text-sm font-bold text-slate-500">{b.next ? `다음 수업 ${dayLabel(b.next)}` : "다음 수업"} · 챙길 학생</p>
          <p className="mt-1 flex items-baseline gap-2"><b className={`${big} ${careCount > 0 ? "text-amber-600" : "text-emerald-600"}`}>{careCount}</b><span className="text-slate-600">명</span></p>
          <p className="mt-1 text-xs text-slate-500">오늘 결석 {b.care.absentToday.length} · 첫 수업 {b.care.firstDay.length} · 입금 대기 {b.care.unpaid.length} <span className="text-sky-deep group-open:hidden">· 이름 보기</span></p>
        </summary>
        <div className="mt-3 space-y-3 border-t border-slate-100 pt-3">
          <div><p className="mb-1 text-xs font-bold text-slate-500">오늘 결석한 학생 (다음 수업에 오는 학생만)</p><Names list={b.care.absentToday} empty="없어요" /></div>
          <div><p className="mb-1 text-xs font-bold text-slate-500">다음 수업이 첫 수업인 학생</p><Names list={b.care.firstDay} empty="없어요" /></div>
          <div><p className="mb-1 text-xs font-bold text-slate-500">아직 입금 대기</p><Names list={b.care.unpaid} empty="없어요" /></div>
        </div>
      </details>

      {/* ③ 다음 수업에 가져갈 교재 */}
      <details className="group rounded-3xl bg-white p-5 shadow-sm" open={bookCount > 0}>
        <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
          <p className="text-sm font-bold text-slate-500">{b.next ? `${dayLabel(b.next)} ` : ""}가져갈 교재 (현장 첫 수업)</p>
          <p className="mt-1 flex items-baseline gap-2"><b className={`${big} text-sky-deep`}>{bookCount}</b><span className="text-slate-600">권 · 학생 {b.books.reduce((n, x) => n + x.students, 0)}명</span></p>
          <p className="mt-1 text-xs text-slate-500">{bookCount === 0 ? "새로 줄 교재가 없어요" : (Object.entries(b.bookTotal) as [BookId, number][]).map(([k, n]) => `${BOOKS[k]} ${n}`).join(" · ")}</p>
        </summary>
        <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 text-sm">
          {b.books.map((x) => (
            <p key={String(x.slot)}><b className="text-sky-ink">{slotName(x.slot)}</b> <span className="text-slate-500">({x.students}명)</span> · {(Object.entries(x.counts) as [BookId, number][]).map(([k, n]) => `${BOOKS[k]} ${n}권`).join(" · ")}</p>
          ))}
          <Link href="/admin/roster" className="inline-block font-bold text-sky-deep underline underline-offset-2">현장 명단(교재 지급)에서 보기</Link>
        </div>
      </details>
    </section>
  );
}
