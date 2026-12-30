// 교차수강 신청 규칙 (2026-12-16 Vella: 방학에는 학생이 많아 좌석이 모자라니 교차수강을 신청받아요)
// - 2027년 1월부터 매달(2026-12-31 Vella: 3월에도 앞으로 계속). 현장 학생은 날짜별로 하루씩, 전날까지. 자리가 있으면 바로 확정(선착순).
// - 자리 = 강의실 정원 − 그 수업 칸(예: 오후 15:10 LC)에 앉는 현장 학생. 그날 다른 시간대로 옮겨 간 학생은 빼고, 옮겨 온 학생은 더해요.
// - 학생이 듣는 칸마다(종합반 = RC + LC, 단과 = 그 과목, 속성반 = 세 칸 모두) 한 자리씩 남아 있어야 신청돼요.
import { TRACK_PARTS, slotsFor, type CourseId, type TimeSlot, type Track } from "@/lib/config";
import { lectureDay } from "@/lib/access";
import type { Lecture } from "@/lib/db";
import { boardRows, type BoardRow } from "@/lib/lectureBoard";

export const CROSS_CAPACITY_KEY = "class_capacity";
export const CROSS_CAPACITY_DEFAULT = 90;
export const capacityOf = (v: string | null | undefined) => { const n = Number(v); return Number.isInteger(n) && n > 0 && n <= 500 ? n : CROSS_CAPACITY_DEFAULT; };

export type CrossApp = { id: string; cohort: string; kind: string; course: CourseId; track: Track; slot: TimeSlot | null; status: string };
export type CrossMove = { app_id: string; day: string; slot: TimeSlot };

// 교차수강 신청을 받는 달 · 받는 학생
export const CROSS_FROM = "2027-01";
export const crossMonth = (cohort: string) => cohort >= CROSS_FROM;
export const crossEligible = (a: CrossApp) => crossMonth(a.cohort) && a.kind === "onsite" && (a.status === "paid" || a.status === "shipped") && !!a.slot;

// 교차수강을 신청할 수 있는 학생: 현장(좌석 확인) + 불라방(좌석 없이) (2026-12-30 Vella: 신청하면 그 시간 불라방이 열려요)
export const crossAllowed = (a: CrossApp) => crossMonth(a.cohort) && (a.status === "paid" || a.status === "shipped") && !!a.slot;

// 볼 수 있는 시간대의 강의인지: 녹화본 = 내가 등록한 시간대만 · 다른 시간대는 신청한 그날 하루 라이브만.
// 2026년 12월까지는 시간대로 막지 않아요. 반·과목·납부·기간은 lib/access.ts가 따로 봐요.
export function slotOpen(a: { id: string; cohort: string; slot: TimeSlot | null }, l: Pick<Lecture, "slot" | "class_day" | "created_at">, moves: CrossMove[], today: string): boolean {
  if (!crossMonth(a.cohort) || !a.slot || !l.slot || l.slot === a.slot) return true;
  return lectureDay(l) === today && moves.some((m) => m.app_id === a.id && m.day === today && m.slot === l.slot);
}

// 그 학생이 그 시간대에서 듣는 수업 칸
export const rowsFor = (a: Pick<CrossApp, "cohort" | "course" | "track">, slot: TimeSlot): BoardRow[] =>
  boardRows(a.cohort).filter((r) => r.slot === slot && (a.course === "intensive" || r.courses.includes(a.course as "start" | "solve")) && TRACK_PARTS[a.track].includes(r.part));

// 옮겨 갈 수 있는 시간대 (그 반 수업이 있는 다른 시간대)
export const crossSlots = (a: CrossApp): TimeSlot[] => slotsFor(a.cohort, a).filter((s) => s !== a.slot && rowsFor(a, s).length > 0);

// 신청할 수 있는 날: 현장은 내일부터(전날까지 신청 · 좌석), 불라방은 오늘도 돼요(좌석이 없어요)
// 현장은 이번 주 · 다음 주 수업까지만(2026-12-30 Vella: 자리만 잡아 두는 허위 신청 방지)
export function crossUntil(today: string): string {
  const t = Date.parse(`${today}T00:00:00Z`);
  return new Date(t + (13 - ((new Date(t).getUTCDay() + 6) % 7)) * 86400000).toISOString().slice(0, 10); // 다음 주 일요일
}
export const crossDays = (classDays: string[], today: string, kind = "onsite") => classDays.filter((d) => (kind === "online" ? d >= today : d > today && d <= crossUntil(today)));

// 신청하고 안 온 날: 신청한 지난 수업일에 출석 기록이 하나도 없음. 2번이면 그 달 현장 교차수강을 더 신청할 수 없어요.
// 날짜로 그때그때 계산해요 → 쌤이 [출석·숙제]에서 출석으로 고치면 저절로 풀려요. 불라방은 자리를 안 차지해서 세지 않아요.
export function noShows(a: Pick<CrossApp, "id" | "kind">, moves: CrossMove[], came: Set<string>, classDays: string[], today: string): string[] {
  if (a.kind !== "onsite") return [];
  return moves.filter((m) => m.app_id === a.id && m.day < today && classDays.includes(m.day) && !came.has(m.day)).map((m) => m.day).sort();
}

// 그날 그 학생이 앉는 시간대 (신청이 있으면 그 시간대)
const slotOn = (a: CrossApp, day: string, moves: CrossMove[]) => moves.find((m) => m.app_id === a.id && m.day === day)?.slot ?? a.slot;

// 그날 수업 칸마다 앉는 인원. daysOf = 그 학생 반의 수업일(격일반은 자기 수업일에만 와요)
export function seated(day: string, cohort: string, apps: CrossApp[], daysOf: (a: CrossApp) => Set<string> | undefined, moves: CrossMove[]): Map<string, number> {
  const out = new Map(boardRows(cohort).map((r) => [r.id, 0]));
  for (const a of apps) {
    if (a.cohort !== cohort || !crossEligible(a) || !(daysOf(a)?.has(day) ?? true)) continue;
    const s = slotOn(a, day, moves);
    if (!s) continue;
    for (const r of rowsFor(a, s)) out.set(r.id, (out.get(r.id) ?? 0) + 1);
  }
  return out;
}

// 이 학생이 그날 그 시간대로 옮길 자리가 있는지 (듣는 칸 모두에 한 자리씩)
export function hasSeat(a: CrossApp, day: string, slot: TimeSlot, apps: CrossApp[], daysOf: (a: CrossApp) => Set<string> | undefined, moves: CrossMove[], capacity: number): boolean {
  const others = moves.filter((m) => !(m.app_id === a.id && m.day === day)); // 내 예전 신청은 빼고 계산
  const now = seated(day, a.cohort, apps, daysOf, others);
  const mine = slotOn(a, day, others);
  return rowsFor(a, slot).every((r) => (now.get(r.id) ?? 0) - (mine === slot ? 1 : 0) < capacity);
}

export type CrossCheck = { ok: true } | { ok: false; error: string };
export function checkCross(a: CrossApp | undefined, day: string, slot: TimeSlot, classDays: string[], today: string): CrossCheck {
  if (!a || !crossAllowed(a)) return { ok: false, error: "교차수강 신청은 납부를 마친 수강생만 할 수 있어요." };
  if (!crossSlots(a).includes(slot)) return { ok: false, error: "그 시간대에는 내 반 수업이 없어요." };
  if (!classDays.includes(day)) return { ok: false, error: "내 수업일이 아니에요." };
  if (crossDays([day], today, a.kind).length === 0) return { ok: false, error: a.kind === "online" ? "지난 수업은 신청할 수 없어요." : day > today ? "교차수강은 다음 주 수업까지만 신청할 수 있어요." : "교차수강은 수업 전날까지 신청할 수 있어요." };
  return { ok: true };
}
