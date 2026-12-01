// 관리 '오늘 한눈에' 계산 (2026-12-01 Vella: 수업하면서 한눈에 — 오늘 결석 몇 명, 내일 누구를 더 챙길지, 교재는 무엇을 몇 권)
// DB 없이 계산해요 (테스트 tests/today-board.test.ts). 수업일·출석은 호출하는 쪽에서 넘겨요.
import type { BookId, CourseId, Kind, TimeSlot, Track } from "./config";

export type BoardStudent = {
  id: string; name: string; course: CourseId; track: Track; slot: TimeSlot | null; kind: Kind;
  status: string; // pending · paid · shipped
  books: BookId[]; pickup?: string | null; pickup_date?: string | null;
  days: string[]; // 이 학생이 실제로 듣는 수업일 (중간 등록생은 첫 수업일부터)
};

export type TodayBoard = {
  today: string; hasClassToday: boolean; next: string | null;
  // 오늘: 시간대별 출석·결석 (현장·불라방 함께, 납부 완료만)
  todayBySlot: { slot: TimeSlot | null; total: number; came: number; absent: BoardStudent[] }[];
  // 다음 수업에서 챙길 학생
  care: { absentToday: BoardStudent[]; firstDay: BoardStudent[]; unpaid: BoardStudent[] };
  // 다음 수업에 가져갈 교재: 그날 첫 수업인 현장 학생(납부 완료·아직 안 받음)에게 줄 책
  books: { slot: TimeSlot | null; students: number; counts: Partial<Record<BookId, number>> }[];
  bookTotal: Partial<Record<BookId, number>>;
};

const paid = (s: BoardStudent) => s.status === "paid" || s.status === "shipped";
const SLOTS: (TimeSlot | null)[] = ["am", "pm", null];

export function buildTodayBoard(students: BoardStudent[], attendedToday: Set<string>, today: string): TodayBoard {
  const allDays = [...new Set(students.flatMap((s) => s.days))].sort();
  const next = allDays.find((d) => d > today) ?? null;
  const hasClassToday = allDays.includes(today);

  const todayBySlot = SLOTS.map((slot) => {
    const list = students.filter((s) => paid(s) && (s.slot ?? null) === slot && s.days.includes(today));
    const absent = list.filter((s) => !attendedToday.has(s.id));
    return { slot, total: list.length, came: list.length - absent.length, absent };
  }).filter((x) => x.total > 0);

  const nextStudents = next ? students.filter((s) => s.days.includes(next)) : [];
  const firstDay = nextStudents.filter((s) => paid(s) && s.days[0] === next);
  const care = {
    absentToday: nextStudents.filter((s) => paid(s) && s.days.includes(today) && !attendedToday.has(s.id)),
    firstDay,
    unpaid: nextStudents.filter((s) => s.status === "pending"),
  };

  // 교재: 현장 학생은 첫 수업 날 강의실에서 받아요 (status paid = 아직 안 받음)
  const give = firstDay.filter((s) => s.kind === "onsite" && s.status === "paid");
  const count = (list: BoardStudent[]) => {
    const out: Partial<Record<BookId, number>> = {};
    for (const s of list) for (const b of s.books) out[b] = (out[b] ?? 0) + 1;
    return out;
  };
  const books = SLOTS.map((slot) => {
    const list = give.filter((s) => (s.slot ?? null) === slot);
    return { slot, students: list.length, counts: count(list) };
  }).filter((x) => x.students > 0);
  return { today, hasClassToday, next, todayBySlot, care, books, bookTotal: count(give) };
}
