// 관리 화면 맨 위 '오늘 한눈에' (2026-12-02 Vella: 모두를 세지 말고 놓치면 안 되는 학생만)
// ① 교재 줄 학생(아직 못 받은 현장 학생: 첫 수업 · 계속 결석 · 2회차부터 나오는 격일반) ② 계속 결석 ③ 오늘 출석(수업이 시작된 시간대만)
// 수업 기수(날짜 기준) 학생만. 카드를 누르면 이름이 펼쳐지고, 이름을 누르면 학생 통합 화면으로 가요.
import Link from "next/link";
import { BOOKS, COURSES, TIME_SLOTS, TRACKS, dayLabel, todayKST, type BookId } from "@/lib/config";
import { getStudentProfiles, listStamps, listCohortApplications } from "@/lib/db";
import CopyText from "./CopyText";
import { classCohortNow } from "@/lib/classCohort";
import { classDaysOf } from "@/lib/classCalendar";
import { studentDays } from "@/lib/studentDays";
import { safe } from "@/lib/safe";
import { buildTodayBoard, type BoardStudent, type BookCount, type TodayBoard as Board } from "@/lib/todayBoard";

const slotName = (s: string | null) => (s === "am" || s === "pm" ? TIME_SLOTS[s] : "시간 미정");
const klass = (s: BoardStudent) => `${COURSES[s.course].label}${s.track !== "all" ? ` ${TRACKS[s.track]}` : ""}`;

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
    students.push({ id: a.id, name: a.name, course: a.course, track: a.track, slot: a.slot ?? null, kind: a.kind, status: a.status, books: a.books as BookId[], days: studentDays(dayCache.get(k)!, a.created_at) });
  }
  const attended = new Map<string, Set<string>>();
  const homework = new Map<string, Set<string>>();
  const stamps = await listStamps(apps.map((a) => a.id));
  for (const x of stamps.attendance) (attended.get(x.app_id) ?? attended.set(x.app_id, new Set()).get(x.app_id)!).add(x.day);
  for (const x of stamps.homework) (homework.get(x.app_id) ?? homework.set(x.app_id, new Set()).get(x.app_id)!).add(x.day);
  // 연락처: 신청서(불라방) 번호 → 없으면 첫 수업 미션에서 적은 번호
  const profiles = await safe("todayBoard.phones", () => getStudentProfiles(apps.map((a) => a.student_no ?? "").filter(Boolean)), []);
  const phoneOf = new Map(profiles.map((p) => [p.student_no, p.phone]));
  const noOf = new Map(apps.map((a) => [a.id, a.student_no ?? ""]));
  const appPhone = new Map(apps.map((a) => [a.id, a.phone]));
  for (const s of students) s.phone = appPhone.get(s.id) || phoneOf.get(noOf.get(s.id) ?? "") || null;
  return buildTodayBoard(students, attended, today, homework);
}

const Chip = ({ s, note }: { s: BoardStudent; note?: string }) => (
  <Link href={`/admin/students/${s.id}`} className="rounded-full bg-white px-2.5 py-1 text-sm text-slate-700 ring-1 ring-slate-200 hover:ring-sky-deep">
    <b className="text-sky-ink">{s.name}</b> <span className="text-xs text-slate-400">{klass(s)} · {slotName(s.slot)}{note ? ` · ${note}` : ""}</span>
  </Link>
);
const bookLine = (list: BookCount[]) => list.map((x) => `${slotName(x.slot)} ${(Object.entries(x.counts) as [BookId, number][]).map(([k, n]) => `${BOOKS[k]} ${n}`).join(" · ")}`).join(" / ");
const total = (list: BookCount[]) => list.reduce((n, x) => n + Object.values(x.counts).reduce((m, y) => m + (y ?? 0), 0), 0);

export default async function TodayBoard() {
  const b = await safe("todayBoard", load, null);
  if (!b) return null;
  const started = b.todayBySlot.filter((x) => x.started);
  const absent = started.reduce((n, x) => n + x.absent.length, 0);
  const big = "font-jua text-4xl leading-none";
  const giveToday = b.give.filter((g) => g.when === "today");
  const giveNext = b.give.filter((g) => g.when === "next");
  const giveLater = b.give.filter((g) => g.when === "later");
  return (
    <section aria-label="오늘 한눈에" className="grid items-start gap-3 lg:grid-cols-3">
      {/* ① 교재를 아직 못 받은 현장 학생 */}
      <details className="group rounded-3xl bg-white p-5 shadow-sm lg:col-span-2" open={b.give.length > 0 && b.give.length <= 15}>
        <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
          <p className="text-sm font-bold text-slate-500">교재 줄 학생 <span className="font-normal">· 아직 교재를 못 받은 현장 학생 (첫 수업 · 결석 · 2회차부터 나오는 격일반)</span></p>
          <p className="mt-1 flex flex-wrap items-baseline gap-x-2"><b className={`${big} ${b.give.length > 0 ? "text-amber-600" : "text-emerald-600"}`}>{b.give.length}</b><span className="text-slate-600">명{b.give.length > 0 ? ` · 오늘 ${giveToday.length} · 다음 수업 ${giveNext.length}${giveLater.length ? ` · 그 뒤 ${giveLater.length}` : ""}` : " · 모두 받았어요"}</span>{b.give.length > 0 && <span className="text-xs text-sky-deep group-open:hidden">이름 보기</span>}</p>
          {total(b.booksToday) > 0 && <p className="mt-1.5 text-sm text-slate-700"><b className="text-sky-ink">오늘 챙길 교재 {total(b.booksToday)}권</b> · {bookLine(b.booksToday)}</p>}
          {total(b.booksNext) > 0 && <p className="mt-0.5 text-sm text-slate-700"><b className="text-sky-ink">{b.next ? dayLabel(b.next) : "다음 수업"} 챙길 교재 {total(b.booksNext)}권</b> · {bookLine(b.booksNext)}</p>}
        </summary>
        <div className="mt-3 space-y-3 border-t border-slate-100 pt-3">
          {([["오늘 오는 학생", giveToday], [`다음 수업${b.next ? ` ${dayLabel(b.next)}` : ""}에 오는 학생`, giveNext], ["그 뒤에 오는 학생", giveLater]] as const).filter(([, list]) => list.length > 0).map(([title, list]) => (
            <div key={title}>
              <p className="mb-1 text-xs font-bold text-slate-500">{title} {list.length}명</p>
              <div className="flex flex-wrap gap-1.5">{list.map((g) => <Chip key={g.s.id} s={g.s} note={g.reason} />)}</div>
            </div>
          ))}
          <p className="text-xs text-slate-500">한 번이라도 출석하면 이 목록에서 빠져요. 출석 전에 교재를 줬다면 <Link href="/admin/roster" className="font-bold text-sky-deep underline">현장 명단</Link>에서 교재 수령 완료로 바꿔 주세요.</p>
        </div>
      </details>

      {/* 수업 요약: 가장 최근 수업의 결석 · 기한이 지난 숙제 미제출 — 이름·연락처를 한 번에 복사 */}
      {b.recap.day && (b.recap.absent.length > 0 || b.recap.hwMissing.length > 0) && (
        <details className="group order-last rounded-3xl bg-white p-5 shadow-sm lg:col-span-3">
          <summary className="flex cursor-pointer list-none flex-wrap items-baseline gap-x-3 gap-y-1 [&::-webkit-details-marker]:hidden">
            <span className="text-sm font-bold text-slate-500">수업 요약 · {dayLabel(b.recap.day)}</span>
            <span className="text-slate-700">결석 <b className="font-jua text-2xl text-red-500">{b.recap.absent.length}</b>명</span>
            <span className="text-slate-700">숙제 미제출 <b className="font-jua text-2xl text-amber-600">{b.recap.hwMissing.length}</b>명</span>
            <span className="text-xs text-sky-deep group-open:hidden">이름 보기 · 연락처 복사</span>
          </summary>
          <div className="mt-3 grid gap-4 border-t border-slate-100 pt-3 lg:grid-cols-2">
            <div className="space-y-2">
              <p className="flex items-center justify-between gap-2 text-xs font-bold text-slate-500">{dayLabel(b.recap.day)} 결석 {b.recap.absent.length}명 <CopyText label="이름·연락처 복사" className="rounded-full bg-sky-soft px-3 py-1 text-xs font-bold text-sky-ink" text={b.recap.absent.map((s) => `${s.name}\t${klass(s)} ${slotName(s.slot)}\t${s.phone ?? ""}`).join("\n")} /></p>
              <div className="flex flex-wrap gap-1.5">{b.recap.absent.length ? b.recap.absent.map((s) => <Chip key={s.id} s={s} note={s.phone ?? undefined} />) : <span className="text-sm text-slate-400">없어요</span>}</div>
            </div>
            <div className="space-y-2">
              <p className="flex items-center justify-between gap-2 text-xs font-bold text-slate-500">숙제 미제출 {b.recap.hwMissing.length}명 (기한이 지난 가장 최근 숙제) <CopyText label="이름·연락처 복사" className="rounded-full bg-sky-soft px-3 py-1 text-xs font-bold text-sky-ink" text={b.recap.hwMissing.map((x) => `${x.s.name}\t${klass(x.s)} ${slotName(x.s.slot)}\t${x.s.phone ?? ""}`).join("\n")} /></p>
              <div className="flex flex-wrap gap-1.5">{b.recap.hwMissing.length ? b.recap.hwMissing.map((x) => <Chip key={x.s.id} s={x.s} note={`${dayLabel(x.day)} 숙제`} />) : <span className="text-sm text-slate-400">없어요</span>}</div>
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-500">이 학생들 강의실에는 &apos;숙제를 아직 안 냈어요&apos; · &apos;출석 기록이 없어요&apos; 안내가 저절로 떠요. 복사한 명단은 이름 · 반 · 연락처 순서(탭)라 엑셀·카톡에 바로 붙여 넣을 수 있어요.</p>
        </details>
      )}

      <div className="space-y-3">
        {/* ② 오늘 출석 (수업이 시작된 시간대만) */}
        <details className="group rounded-3xl bg-white p-5 shadow-sm">
          <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
            <p className="text-sm font-bold text-slate-500">오늘 {dayLabel(b.today)} 출석</p>
            {!b.hasClassToday ? <p className="mt-1 font-jua text-xl text-slate-400">수업이 없는 날</p>
              : started.length === 0 ? <p className="mt-1 font-jua text-xl text-slate-400">수업 전이에요</p>
              : <p className="mt-1 flex items-baseline gap-2"><b className={`${big} ${absent > 0 ? "text-red-500" : "text-emerald-600"}`}>{absent}</b><span className="text-slate-600">명 안 옴</span><span className="text-xs text-sky-deep group-open:hidden">이름 보기</span></p>}
            {b.todayBySlot.length > 0 && <p className="mt-1 text-xs text-slate-500">{b.todayBySlot.map((x) => `${slotName(x.slot)} ${x.started ? `${x.came}/${x.total}` : `수업 전(${x.total}명)`}`).join(" · ")}</p>}
          </summary>
          <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
            {started.map((x) => (
              <div key={String(x.slot)}>
                <p className="mb-1 text-xs font-bold text-slate-500">{slotName(x.slot)} 안 온 학생 {x.absent.length}명</p>
                <div className="flex flex-wrap gap-1.5">{x.absent.length ? x.absent.map((s) => <Chip key={s.id} s={s} />) : <span className="text-sm text-slate-400">모두 출석했어요</span>}</div>
              </div>
            ))}
            <Link href="/admin/stamps" className="inline-block text-sm font-bold text-sky-deep underline underline-offset-2">출석·숙제에서 처리하기</Link>
          </div>
        </details>

        {/* ③ 계속 결석 · 입금 대기 (있을 때만) */}
        {(b.streak.length > 0 || b.unpaid.length > 0) && (
          <details className="group rounded-3xl bg-white p-5 shadow-sm">
            <summary className="cursor-pointer list-none text-sm [&::-webkit-details-marker]:hidden">
              <span className="font-bold text-slate-500">더 챙길 학생</span> <span className="text-slate-600">{[b.streak.length ? `연속 결석 ${b.streak.length}명` : "", b.unpaid.length ? `입금 대기 ${b.unpaid.length}명` : ""].filter(Boolean).join(" · ")}</span> <span className="text-xs text-sky-deep group-open:hidden">이름 보기</span>
            </summary>
            <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
              {b.streak.length > 0 && <div className="flex flex-wrap gap-1.5">{b.streak.map((x) => <Chip key={x.s.id} s={x.s} note={`연속 결석 ${x.n}회`} />)}</div>}
              {b.unpaid.length > 0 && <div className="flex flex-wrap gap-1.5">{b.unpaid.map((s) => <Chip key={s.id} s={s} note="입금 대기" />)}</div>}
            </div>
          </details>
        )}
      </div>
    </section>
  );
}
