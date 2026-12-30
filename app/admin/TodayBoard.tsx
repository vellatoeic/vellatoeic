// 관리 화면 맨 위 '오늘 한눈에' (2026-12-02 Vella: 모두를 세지 말고 놓치면 안 되는 학생만)
// ① 교재 줄 학생(아직 못 받은 현장 학생: 첫 수업 · 계속 결석 · 2회차부터 나오는 격일반) ② 계속 결석 ③ 오늘 출석(수업이 시작된 시간대만)
// 수업 기수(날짜 기준) 학생만. 카드를 누르면 이름이 펼쳐지고, 이름을 누르면 학생 통합 화면으로 가요.
import Link from "next/link";
import { BOOKS, COURSES, TIME_SLOTS, isTimeSlot, TRACKS, dayLabel, todayKST, isDeskPickup, type BookId } from "@/lib/config";
import { getStudentProfiles, listStamps, listCohortApplications } from "@/lib/db";
import { bulkConfirmClassBooks } from "@/app/actions";
import CopyText from "./CopyText";
import { classCohortNow } from "@/lib/classCohort";
import { classDaysOf, scheduleDays } from "@/lib/classCalendar";
import { studentDays } from "@/lib/studentDays";
import { safe } from "@/lib/safe";
import { buildTodayBoard, type BoardStudent, type BookCount, type TodayBoard as Board } from "@/lib/todayBoard";

const slotName = (s: string | null) => (s && isTimeSlot(s) ? TIME_SLOTS[s] : "시간 미정");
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
    students.push({ id: a.id, name: a.name, course: a.course, track: a.track, slot: a.slot ?? null, kind: a.kind, desk: isDeskPickup(a), status: a.status, books: a.books as BookId[], days: studentDays(dayCache.get(k)!, a.created_at) });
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

// 시간대(오전 → 저녁 → 미정) → 반마다 한 줄: 인원 + 이름(쉼표). 이름을 누르면 학생 통합 화면 (2026-12-02 Vella: 리스트로 한눈에)
function GroupList({ rows, empty = "없어요" }: { rows: { s: BoardStudent; note?: string }[]; empty?: string }) {
  if (rows.length === 0) return <p className="text-sm text-slate-400">{empty}</p>;
  const groups = (["am", "af", "pm", null] as const).flatMap((slot) => {
    const mine = rows.filter((r) => (r.s.slot ?? null) === slot);
    return [...new Set(mine.map((r) => klass(r.s)))].map((k, n) => ({ slot, first: n === 0, k, list: mine.filter((r) => klass(r.s) === k) }));
  });
  return (
    <table className="w-full text-left text-sm">
      <tbody className="divide-y divide-slate-100">
        {groups.map((g) => (
          <tr key={`${g.slot}-${g.k}`} className="align-top">
            <td className="w-16 whitespace-nowrap py-1.5 pr-2 font-bold text-sky-ink">{g.first ? slotName(g.slot) : ""}</td>
            <td className="w-32 whitespace-nowrap py-1.5 pr-2 text-slate-600">{g.k}</td>
            <td className="w-8 whitespace-nowrap py-1.5 pr-2 font-jua text-base text-slate-700">{g.list.length}</td>
            <td className="py-1.5">
              {g.list.map((r, n) => (
                <span key={r.s.id} className="mr-2 inline-block whitespace-nowrap">
                  <Link href={`/admin/students/${r.s.id}`} className="font-bold text-sky-ink underline decoration-sky-main underline-offset-2">{r.s.name}</Link>
                  {r.note && <span className="ml-1 text-xs text-slate-400">{r.note}</span>}{n < g.list.length - 1 ? "," : ""}
                </span>
              ))}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
const bookLine = (list: BookCount[]) => list.map((x) => `${slotName(x.slot)} ${(Object.entries(x.counts) as [BookId, number][]).map(([k, n]) => `${BOOKS[k]} ${n}`).join(" · ")}`).join(" / ");
const total = (list: BookCount[]) => list.reduce((n, x) => n + Object.values(x.counts).reduce((m, y) => m + (y ?? 0), 0), 0);

// books = false: [출석·숙제]에서는 교재 줄 학생 칸을 빼요 (2026-12-17 Vella: 매일 수업 화면에는 필요 없어요 · 신청 관리 첫 화면에만)
// part: [출석·숙제]에서는 "top"(오늘 출석만)을 맨 위에, "extra"(수업 요약 · 더 챙길 학생)를 화면 맨 아래에 따로 둬요 (2026-12-17 Vella)
export default async function TodayBoard({ books = true, part = "all" }: { books?: boolean; part?: "all" | "top" | "extra" }) {
  const b = await safe("todayBoard", load, null);
  // 교재 줄 학생은 개강 뒤 DAY 10까지만 맨 위에 (2026-12-16 Vella: 그 뒤로는 중요하지 않은데 계속 맨 위에 보여요) → DAY 10이 지나면 맨 아래로 내리고 접어 둬요
  const booksLate = await safe("todayBoard.booksLate", async () => { const today = todayKST(); const days = await scheduleDays(await classCohortNow(today), "start-all"); return days.length >= 10 && today > days[9]; }, false);
  if (!b) return null;
  const started = b.todayBySlot.filter((x) => x.started);
  const absent = started.reduce((n, x) => n + x.absent.length, 0);
  const big = "font-jua text-4xl leading-none";
  const giveToday = b.give.filter((g) => g.when === "today");
  const giveNext = b.give.filter((g) => g.when === "next");
  const giveLater = b.give.filter((g) => g.when === "later");
  // 표: 시간대(오전 → 저녁 → 미정) → 반마다 한 줄
  const order = ["am", "af", "pm", null] as const;
  const giveRows = order.flatMap((slot) => {
    const mine = b.give.filter((g) => (g.s.slot ?? null) === slot);
    const classes = [...new Set(mine.map((g) => klass(g.s)))];
    return classes.map((k, n) => {
      const list = mine.filter((g) => klass(g.s) === k);
      const counts: Partial<Record<BookId, number>> = {};
      for (const g of list) for (const bk of g.s.books) counts[bk] = (counts[bk] ?? 0) + 1;
      return { key: `${slot}-${k}`, slot, first: n === 0, klass: k, list, books: (Object.entries(counts) as [BookId, number][]).map(([id, c]) => `${BOOKS[id]} ${c}`).join(" · ") };
    });
  });
  return (
    <section aria-label="오늘 한눈에" className="grid items-start gap-3 lg:grid-cols-3">
      {/* ① 교재를 아직 못 받은 현장 학생 */}
      {books && part !== "extra" && <details className={`group rounded-3xl bg-white shadow-sm ${booksLate ? "order-last p-4 lg:col-span-3" : "p-5 lg:col-span-2"}`} open={!booksLate && b.give.length > 0}>
        <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
          <p className="text-sm font-bold text-slate-500">교재 줄 학생 <span className="font-normal">· 아직 교재를 못 받은 현장 학생 (첫 수업 · 결석 · 2회차부터 나오는 격일반)</span></p>
          <p className="mt-1 flex flex-wrap items-baseline gap-x-2"><b className={`${booksLate ? "font-jua text-2xl leading-none" : big} ${b.give.length > 0 ? "text-amber-600" : "text-emerald-600"}`}>{b.give.length}</b><span className="text-slate-600">명{b.give.length > 0 ? ` · 오늘 ${giveToday.length} · 다음 수업 ${giveNext.length}${giveLater.length ? ` · 그 뒤 ${giveLater.length}` : ""}` : " · 모두 받았어요"}</span>{b.give.length > 0 && <span className="text-xs text-sky-deep group-open:hidden">이름 보기</span>}</p>
          {total(b.booksToday) > 0 && <p className="mt-1.5 text-sm text-slate-700"><b className="text-sky-ink">오늘 챙길 교재 {total(b.booksToday)}권</b> · {bookLine(b.booksToday)}</p>}
          {total(b.booksNext) > 0 && <p className="mt-0.5 text-sm text-slate-700"><b className="text-sky-ink">{b.next ? dayLabel(b.next) : "다음 수업"} 챙길 교재 {total(b.booksNext)}권</b> · {bookLine(b.booksNext)}</p>}
        </summary>
        <div className="mt-3 space-y-3 border-t border-slate-100 pt-3">
          {/* 시간대 → 반마다 한 줄 (2026-12-02 Vella: 하나하나 나열하지 말고 리스트로) */}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] text-left text-sm">
              <thead className="text-xs text-slate-400">
                <tr><th className="py-1 pr-3 font-bold">시간대</th><th className="py-1 pr-3 font-bold">반</th><th className="py-1 pr-3 font-bold">인원</th><th className="py-1 pr-3 font-bold">학생 (언제 · 까닭)</th><th className="py-1 font-bold">챙길 교재</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {giveRows.map((g) => (
                  <tr key={g.key} className="align-top">
                    <td className="whitespace-nowrap py-2 pr-3 font-bold text-sky-ink">{g.first ? slotName(g.slot) : ""}</td>
                    <td className="whitespace-nowrap py-2 pr-3 text-slate-700">{g.klass}</td>
                    <td className="whitespace-nowrap py-2 pr-3 font-jua text-lg text-amber-600">{g.list.length}</td>
                    <td className="py-2 pr-3">
                      {g.list.map((x, n) => (
                        <span key={x.s.id} className="mr-2 inline-block whitespace-nowrap">
                          <Link href={`/admin/students/${x.s.id}`} className="font-bold text-sky-ink underline decoration-sky-main underline-offset-2">{x.s.name}</Link>
                          <span className={`ml-1 text-xs ${x.reason.startsWith("결석") ? "text-red-500" : "text-slate-400"}`}>{x.when === "today" ? "오늘" : x.day ? dayLabel(x.day) : ""} · {x.reason.replace(/ · 아직 못 받음$/, "").replace(/^\d+\/\d+ /, "")}</span>{n < g.list.length - 1 ? "," : ""}
                        </span>
                      ))}
                    </td>
                    <td className="whitespace-nowrap py-2 text-slate-600">{g.books}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-slate-500">QR로 출석한 학생은 이 목록에서 빠져요. 출석 없이 교재만 줬다면 <Link href="/admin/roster" className="font-bold text-sky-deep underline">현장 명단</Link>에서 교재 수령 완료로 바꿔 주세요.</p>
        </div>
      </details>}

      {/* 출석은 했는데 교재 [받았어요]를 안 누른 현장 학생 */}
      {books && part !== "extra" && b.unconfirmed.length > 0 && (
        <details className="group rounded-3xl bg-white p-5 shadow-sm lg:col-span-3">
          <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
            <span className="text-sm font-bold text-slate-500">교재 수령 확인 안 됨</span> <b className="font-jua text-2xl text-amber-600">{b.unconfirmed.length}</b>명 <span className="text-xs text-slate-500">· 출석했지만 [받았어요]를 안 눌렀어요</span> <span className="text-xs text-sky-deep group-open:hidden">이름 보기</span>
          </summary>
          <form action={bulkConfirmClassBooks} className="mt-3 space-y-3 border-t border-slate-100 pt-3">
            <div className="flex flex-wrap gap-2 text-sm">
              {b.unconfirmed.map((s) => <label key={s.id} className="flex items-center gap-1.5 rounded-full bg-sky-soft px-3 py-1.5"><input type="checkbox" name="ids" value={s.id} defaultChecked /><b>{s.name}</b><span className="text-xs text-slate-500">{klass(s)} · {slotName(s.slot)}</span></label>)}
            </div>
            <button className="btn !py-2 !text-sm">체크한 학생 교재 수령 완료</button>
            <p className="text-xs text-slate-500">아직 못 받은 학생은 체크를 빼 주세요. 다음 QR 출석 때 &apos;교재 받으셨나요?&apos;를 다시 물어요.</p>
          </form>
        </details>
      )}

      {/* 수업 요약: 가장 최근 수업의 결석 · 기한이 지난 숙제 미제출 — 이름·연락처를 한 번에 복사 */}
      {part !== "top" && b.recap.day && (b.recap.absent.length > 0 || b.recap.hwMissing.length > 0) && (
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
              <GroupList rows={b.recap.absent.map((s) => ({ s, note: s.phone ?? undefined }))} />
            </div>
            <div className="space-y-2">
              <p className="flex items-center justify-between gap-2 text-xs font-bold text-slate-500">숙제 미제출 {b.recap.hwMissing.length}명 (기한이 지난 가장 최근 숙제) <CopyText label="이름·연락처 복사" className="rounded-full bg-sky-soft px-3 py-1 text-xs font-bold text-sky-ink" text={b.recap.hwMissing.map((x) => `${x.s.name}\t${klass(x.s)} ${slotName(x.s.slot)}\t${x.s.phone ?? ""}`).join("\n")} /></p>
              <GroupList rows={b.recap.hwMissing.map((x) => ({ s: x.s, note: `${dayLabel(x.day)} 숙제` }))} />
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-500">이 학생들 강의실에는 &apos;숙제를 아직 안 냈어요&apos; · &apos;출석 기록이 없어요&apos; 안내가 저절로 떠요. 복사한 명단은 이름 · 반 · 연락처 순서(탭)라 엑셀·카톡에 바로 붙여 넣을 수 있어요.</p>
        </details>
      )}

      <div className={`space-y-3 ${part === "extra" ? "lg:col-span-3" : ""}`}>
        {/* ② 오늘 출석 (수업이 시작된 시간대만) */}
        <details className={`group rounded-3xl bg-white p-5 shadow-sm ${part === "extra" ? "hidden" : ""}`}>
          <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
            <p className="text-sm font-bold text-slate-500">오늘 {dayLabel(b.today)} 출석</p>
            {!b.hasClassToday ? <p className="mt-1 font-jua text-xl text-slate-400">수업이 없는 날</p>
              : started.length === 0 ? <p className="mt-1 font-jua text-xl text-slate-400">수업 전이에요</p>
              : <p className="mt-1 flex items-baseline gap-2"><b className={`${big} text-sky-deep`}>{started.reduce((n, x) => n + x.came, 0)}</b><span className="text-slate-600">명 출석 <span className="text-slate-400">/ {started.reduce((n, x) => n + x.total, 0)}명</span></span><span className="text-xs text-slate-400 group-open:hidden">{absent > 0 ? `출석 기록 없는 ${absent}명 보기` : ""}</span></p>}
            {b.todayBySlot.length > 0 && <p className="mt-1 text-xs text-slate-500">{b.todayBySlot.map((x) => `${slotName(x.slot)} ${x.started ? `${x.came}/${x.total}` : `수업 전(${x.total}명)`}`).join(" · ")}</p>}
          </summary>
          <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
            {started.map((x) => (
              <div key={String(x.slot)}>
                <p className="mb-1 text-xs font-bold text-slate-500">{slotName(x.slot)} 출석 기록 없는 학생 {x.absent.length}명</p>
                <GroupList rows={x.absent.map((s) => ({ s }))} empty="모두 출석했어요" />
              </div>
            ))}
            <Link href="/admin/stamps" className="inline-block text-sm font-bold text-sky-deep underline underline-offset-2">출석·숙제에서 처리하기</Link>
          </div>
        </details>

        {/* ③ 계속 결석 · 입금 대기 (있을 때만) */}
        {part !== "top" && (b.streak.length > 0 || b.unpaid.length > 0) && (
          <details className="group rounded-3xl bg-white p-5 shadow-sm">
            <summary className="cursor-pointer list-none text-sm [&::-webkit-details-marker]:hidden">
              <span className="font-bold text-slate-500">더 챙길 학생</span> <span className="text-slate-600">{[b.streak.length ? `연속 결석 ${b.streak.length}명` : "", b.unpaid.length ? `입금 대기 ${b.unpaid.length}명` : ""].filter(Boolean).join(" · ")}</span> <span className="text-xs text-sky-deep group-open:hidden">이름 보기</span>
            </summary>
            <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
              {b.streak.length > 0 && <GroupList rows={b.streak.map((x) => ({ s: x.s, note: `연속 결석 ${x.n}회` }))} />}
              {b.unpaid.length > 0 && <GroupList rows={b.unpaid.map((s) => ({ s, note: "입금 대기" }))} />}
            </div>
          </details>
        )}
      </div>
    </section>
  );
}
