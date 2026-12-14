// 첫 화면 '○월 강좌 시간표' 카드
// 시간은 lib/config.ts 그 달 시간표(공개 시간표와 같은 값), 개강일은 [수업일 설정]에 저장한 수업일의 첫날이에요.
// 그래서 달마다 손으로 고칠 필요가 없어요. (예전 디자인의 '12월 강좌' 고정 문구 대신)
import { SLOT_ORDER, TIME_SLOTS, timeRange, type CourseId, type TimeSlot, type Track } from "./config";
import type { ScheduleClass } from "./schedule";

export type CourseGroup = "all" | "lc" | "rc" | "alt";
export type CourseCard = {
  group: CourseGroup;
  kind: string; // 종합반 · LC 단과 · RC 단과 · 격일반
  level: string; // 650+ · 750+ · 실전속성
  goal: string; // 650 목표 · 750 목표 · 개념+실전
  days: string; // 월~목 · 월수 · 화목
  count: string; // 월16회 · 월8회
  months: 1 | 2;
  times: { slot: TimeSlot; name: string; time: string }[]; // 그 달에 있는 시간대만 (평달 오전·저녁 / 방학 오전·오후·저녁)
  klass: ScheduleClass; // 개강일을 찾을 반
};

type Base = Omit<CourseCard, "times"> & { course: CourseId; track: Track };
const BASE: Base[] = [
  { group: "all", kind: "종합반", level: "실전속성", goal: "개념+실전 한 번에", days: "월~목", count: "월16회", months: 1, course: "intensive", track: "all", klass: "intensive-all" },
  { group: "all", kind: "종합반", level: "750+", goal: "750 목표", days: "월~목", count: "월16회", months: 1, course: "solve", track: "all", klass: "solve-all" },
  { group: "all", kind: "종합반", level: "650+", goal: "650 목표", days: "월~목", count: "월16회", months: 1, course: "start", track: "all", klass: "start-all" },
  { group: "lc", kind: "LC 단과", level: "650+ · 750+", goal: "LC만 집중", days: "월~목", count: "월16회", months: 1, course: "start", track: "lc", klass: "start-all" },
  { group: "rc", kind: "RC 단과", level: "750+", goal: "750 목표", days: "월~목", count: "월16회", months: 1, course: "solve", track: "rc", klass: "solve-all" },
  { group: "rc", kind: "RC 단과", level: "650+", goal: "650 목표", days: "월~목", count: "월16회", months: 1, course: "start", track: "rc", klass: "start-all" },
  { group: "alt", kind: "격일반", level: "750+", goal: "750 목표", days: "월수", count: "월8회", months: 2, course: "solve", track: "alt_mw", klass: "solve-mw" },
  { group: "alt", kind: "격일반", level: "750+", goal: "750 목표", days: "화목", count: "월8회", months: 2, course: "solve", track: "alt_tt", klass: "solve-tt" },
  { group: "alt", kind: "격일반", level: "650+", goal: "650 목표", days: "월수", count: "월8회", months: 2, course: "start", track: "alt_mw", klass: "start-mw" },
  { group: "alt", kind: "격일반", level: "650+", goal: "650 목표", days: "화목", count: "월8회", months: 2, course: "start", track: "alt_tt", klass: "start-tt" },
];

// 그 달 강좌 카드 (시간은 lib/config.ts의 그 달 시간표 — 방학 달은 3타임)
export function courseCards(cohort?: string | null): CourseCard[] {
  return BASE.map(({ course, track, ...card }) => ({
    ...card,
    times: SLOT_ORDER.map((slot) => ({ slot, name: TIME_SLOTS[slot].replace("반", ""), time: timeRange({ cohort, course, track }, slot) })).filter((t) => t.time),
  }));
}
export const COURSE_CARDS: CourseCard[] = courseCards();

// 예: 2026-12-01 → '12월 1일(화)'
export function startLabel(day: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return "";
  const [y, m, d] = day.split("-").map(Number);
  return `${m}월 ${d}일(${"일월화수목금토"[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]})`;
}
