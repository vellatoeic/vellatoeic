// 관리 '오늘 한눈에' 계산 (2026-12-02 Vella: 모두를 세지 말고, 놓치면 안 되는 학생만)
//   ① 교재를 아직 못 받은 현장 학생: 한 번도 출석하지 않은 납부 완료 학생 — 오늘·다음 수업이 첫 수업(중간 등록, 2회차부터 나오는 격일반)이거나 계속 결석한 학생
//   ② 계속 결석: 최근 수업 2번을 연달아 빠진 학생 (한 번이라도 나온 학생 중에서)
//   ③ 오늘 출석: 수업이 시작된 시간대(한 명이라도 출석)만 안 온 학생을 세요. 수업 전에는 '수업 전'.
// DB 없이 계산해요 (테스트 tests/today-board.test.ts).
import type { BookId, CourseId, Kind, TimeSlot, Track } from "./config";
import { homeworkDeadlineDay } from "./schedule";

export type BoardStudent = {
  id: string; name: string; course: CourseId; track: Track; slot: TimeSlot | null; kind: Kind;
  status: string; // pending · paid · shipped (현장 shipped = 교재 받음으로 표시한 학생)
  books: BookId[];
  days: string[]; // 이 학생이 실제로 듣는 수업일 (중간 등록생은 첫 수업일부터)
  phone?: string | null;
  desk?: boolean; // 데스크에서 교재를 받는 학생 (교재 줄 학생에서 빼요)
};
export type GiveRow = { s: BoardStudent; when: "today" | "next" | "later"; day: string | null; reason: string };
export type BookCount = { slot: TimeSlot | null; students: number; counts: Partial<Record<BookId, number>> };

export type TodayBoard = {
  today: string; hasClassToday: boolean; next: string | null;
  todayBySlot: { slot: TimeSlot | null; total: number; came: number; started: boolean; absent: BoardStudent[] }[];
  give: GiveRow[]; // 교재를 아직 못 받은 현장 학생 (오늘 올 학생 → 다음 수업 → 그 뒤)
  unconfirmed: BoardStudent[]; // 출석했는데 [교재 받았어요]를 아직 안 누른 현장 학생 (2027-01부터)
  booksToday: BookCount[]; booksNext: BookCount[];
  streak: { s: BoardStudent; n: number }[]; // 연속 결석 2회 이상
  unpaid: BoardStudent[]; // 입금 대기인데 오늘·다음 수업 대상
  // 수업 요약 (쌤이 한 화면에서): 가장 최근에 한 수업의 결석 · 기한이 지난 가장 최근 숙제를 안 낸 학생
  recap: { day: string | null; absent: BoardStudent[]; hwMissing: { s: BoardStudent; day: string }[] };
};

const paid = (s: BoardStudent) => s.status === "paid" || s.status === "shipped";
const SLOTS: (TimeSlot | null)[] = ["am", "af", "pm", null]; // 오후반은 방학 시간표 달에만 있어요
const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;

function countBooks(list: BoardStudent[]): BookCount[] {
  return SLOTS.map((slot) => {
    const mine = list.filter((s) => (s.slot ?? null) === slot);
    const counts: Partial<Record<BookId, number>> = {};
    for (const s of mine) for (const b of s.books) counts[b] = (counts[b] ?? 0) + 1;
    return { slot, students: mine.length, counts };
  }).filter((x) => x.students > 0);
}

/** @param attended 학생 id → 출석한 날짜들 */
export function buildTodayBoard(students: BoardStudent[], attended: Map<string, Set<string>>, today: string, homework: Map<string, Set<string>> = new Map()): TodayBoard {
  const allDays = [...new Set(students.flatMap((s) => s.days))].sort();
  const next = allDays.find((d) => d > today) ?? null;
  const hasClassToday = allDays.includes(today);
  const cameOn = (s: BoardStudent, d: string) => attended.get(s.id)?.has(d) ?? false;
  const everCame = (s: BoardStudent) => (attended.get(s.id)?.size ?? 0) > 0;

  const todayBySlot = SLOTS.map((slot) => {
    const list = students.filter((s) => paid(s) && (s.slot ?? null) === slot && s.days.includes(today));
    const came = list.filter((s) => cameOn(s, today)).length;
    const started = came > 0; // 한 명이라도 출석했으면 그 시간대 수업이 시작된 것으로 봐요
    return { slot, total: list.length, came, started, absent: started ? list.filter((s) => !cameOn(s, today)) : [] };
  }).filter((x) => x.total > 0);
  const startedSlots = new Set(todayBySlot.filter((x) => x.started).map((x) => x.slot));

  // 교재를 아직 못 받은 현장 학생
  const give: GiveRow[] = students
    .filter((s) => s.kind === "onsite" && !s.desk && s.status === "paid" && !everCame(s) && s.days.length > 0)
    .map((s) => {
      const missed = s.days.filter((d) => d < today || (d === today && startedSlots.has(s.slot ?? null))).length;
      const day = s.days.find((d) => d >= today) ?? null;
      const when: GiveRow["when"] = day === today ? "today" : day !== null && day === next ? "next" : "later";
      const reason = missed > 0 ? `결석 ${missed}회 · 아직 못 받음` : day === s.days[0] && day !== null ? `${md(day)} 첫 수업${s.track === "alt_mw" || s.track === "alt_tt" ? " (격일반)" : ""}` : "아직 못 받음";
      return { s, when, day, reason };
    })
    .sort((a, b) => (a.day ?? "9999").localeCompare(b.day ?? "9999") || a.s.name.localeCompare(b.s.name, "ko"));

  // 계속 결석: 지난 수업(오늘은 시작된 시간대만) 중 최근 것부터 연달아 빠진 횟수
  const streak = students
    .filter((s) => paid(s) && everCame(s))
    .map((s) => {
      const past = s.days.filter((d) => d < today || (d === today && startedSlots.has(s.slot ?? null))).reverse();
      let n = 0;
      for (const d of past) { if (cameOn(s, d)) break; n++; }
      return { s, n };
    })
    .filter((x) => x.n >= 2)
    .sort((a, b) => b.n - a.n || a.s.name.localeCompare(b.s.name, "ko"));

  // 수업 요약: 가장 최근에 한 수업 (오늘 수업이 시작됐으면 오늘, 아니면 지난 수업일)
  const recapDay = startedSlots.size > 0 ? today : allDays.filter((d) => d < today).at(-1) ?? null;
  const recapAbsent = recapDay
    ? students.filter((s) => paid(s) && s.days.includes(recapDay) && !cameOn(s, recapDay) && (recapDay < today || startedSlots.has(s.slot ?? null)))
    : [];
  // 숙제: 학생마다 기한이 지난 가장 최근 숙제(마지막 수업일 제외)를 안 냈으면
  const hwMissing = students.filter(paid).flatMap((s) => {
    const last = s.days.at(-1);
    const closed = s.days.filter((d) => d !== last && homeworkDeadlineDay(d, s.days) < today).at(-1);
    return closed && !(homework.get(s.id)?.has(closed) ?? false) ? [{ s, day: closed }] : [];
  });

  return {
    unconfirmed: students.filter((s) => s.kind === "onsite" && !s.desk && s.status === "paid" && everCame(s)),
    today, hasClassToday, next, todayBySlot, give,
    recap: { day: recapDay, absent: recapAbsent, hwMissing },
    booksToday: countBooks(give.filter((g) => g.when === "today").map((g) => g.s)),
    booksNext: countBooks(give.filter((g) => g.when === "next").map((g) => g.s)),
    streak,
    unpaid: students.filter((s) => s.status === "pending" && (s.days.includes(today) || (next !== null && s.days.includes(next)))),
  };
}
