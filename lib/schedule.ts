import type { CourseId, Track } from "./config";
import { krHolidaysOf } from "./krHolidays";

export type ScheduleClass = "start-all" | "start-mw" | "start-tt" | "solve-all" | "solve-mw" | "solve-tt" | "intensive-all";

export const SCHEDULE_CLASSES: Record<ScheduleClass, string> = {
  "start-all": "시작반 종합반",
  "start-mw": "시작반 격일반 월수",
  "start-tt": "시작반 격일반 화목",
  "solve-all": "문풀반 종합반",
  "solve-mw": "문풀반 격일반 월수",
  "solve-tt": "문풀반 격일반 화목",
  "intensive-all": "속성반",
};

export function scheduleClassFor(course: CourseId, track: Track): ScheduleClass {
  if (course === "intensive") return "intensive-all";
  if (track === "alt_mw") return `${course}-mw`;
  if (track === "alt_tt") return `${course}-tt`;
  if (track === "alt") return `${course}-mw`;
  return `${course}-all`;
}

export function scheduleKey(cohort: string, klass: ScheduleClass) {
  return `schooldays_${cohort}_${klass}`;
}

const monthShift = (cohort: string, n: number) => {
  const [y, m] = cohort.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};

// 그 기수 수업일·공휴일로 저장할 수 있는 날: 그 달 + 앞뒤 한 달 (2026-11-27 Vella: 12월반이 11월 말에 개강하는 달도 있어요)
function isDateInCohort(day: string, cohort: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^\d{4}-\d{2}$/.test(cohort)) return false;
  if (![monthShift(cohort, -1), cohort, monthShift(cohort, 1)].includes(day.slice(0, 7))) return false;
  const [year, month, date] = day.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, date));
  return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === date;
}

export function holidayKey(cohort: string) {
  return `holidays_${cohort}`;
}

// 공휴일을 저장하지 않은 달의 기본값 = 대한민국 공휴일 표(lib/krHolidays.ts)
export function defaultHolidays(cohort: string): Record<string, string> {
  if (cohort !== "2026-10") return krHolidaysOf(cohort);
  return {
    "2026-10-05": "공휴일",
    "2026-10-09": "한글날",
  };
}

export function parseSchoolDays(value: string, cohort: string): string[] {
  try {
    const result: unknown = JSON.parse(value);
    if (!Array.isArray(result)) return [];
    return [...new Set(result.filter((d): d is string => typeof d === "string" && isDateInCohort(d, cohort)))].sort();
  } catch {
    return [];
  }
}

export function schoolDaysFor(value: string, cohort: string, klass: ScheduleClass): string[] {
  const days = value ? parseSchoolDays(value, cohort) : defaultSchoolDays(cohort, klass);
  if (cohort !== "2026-10" || (klass !== "start-mw" && klass !== "solve-mw")) return days;

  // 10/5 공휴일 수업을 조정해 월수반은 10/16(금)에 보강해요.
  return [...new Set([...days.filter((day) => day !== "2026-10-05"), "2026-10-16"])].sort();
}

export function parseHolidays(value: string, cohort: string): Record<string, string> {
  try {
    const result: unknown = JSON.parse(value);
    if (!result || typeof result !== "object" || Array.isArray(result)) return {};
    return Object.fromEntries(Object.entries(result)
      .filter(([day, name]) => isDateInCohort(day, cohort) && typeof name === "string" && name.trim())
      .map(([day, name]) => [day, String(name).trim().slice(0, 40)]));
  } catch {
    return {};
  }
}

export function defaultSchoolDays(cohort: string, klass: ScheduleClass): string[] {
  if (cohort === "2026-10" && (klass === "start-mw" || klass === "solve-mw")) {
    return [
      "2026-10-07", "2026-10-12", "2026-10-14", "2026-10-16",
      "2026-10-19", "2026-10-21", "2026-10-26", "2026-10-28",
    ];
  }
  // 2026년 10월은 개강일과 공휴일 조정으로 일반 월~목 패턴이 아니에요.
  if (cohort === "2026-10" && !klass.endsWith("-mw") && !klass.endsWith("-tt")) {
    return [
      "2026-10-06", "2026-10-07", "2026-10-08",
      "2026-10-12", "2026-10-13", "2026-10-14", "2026-10-15", "2026-10-16",
      "2026-10-19", "2026-10-20", "2026-10-21", "2026-10-22",
      "2026-10-26", "2026-10-27", "2026-10-28", "2026-10-29",
    ];
  }
  const match = /^(\d{4})-(\d{2})$/.exec(cohort);
  if (!match) return [];
  const year = Number(match[1]);
  const month = Number(match[2]);
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const firstMonday = new Date(Date.UTC(year, month - 1, 1));
  firstMonday.setUTCDate(firstMonday.getUTCDate() + ((8 - firstMonday.getUTCDay()) % 7));
  const weekdays = klass.endsWith("-mw") ? [1, 3] : klass.endsWith("-tt") ? [2, 4] : [1, 2, 3, 4];
  const limit = weekdays.length === 2 ? 8 : 16;
  const days: string[] = [];
  for (let day = firstMonday.getUTCDate(); day <= last && days.length < limit; day++) {
    const dow = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
    if (weekdays.includes(dow)) days.push(`${cohort}-${String(day).padStart(2, "0")}`);
  }
  return days;
}

export function homeworkAssignmentDays(scheduleDays: string[]): string[] {
  return [...new Set(scheduleDays)].sort(); // 첫 수업은 [숙제 확인]만 눌러도 별을 받아요.
}

// 숙제 별 기한 (2026-11-30 Vella): 보통은 수업 당일 또는 다음 날. 그 주의 마지막 수업(다음 수업이 다음 주) 숙제는 다음 수업일까지.
// classDays = 그 학생 반 수업일(일정표). 예: 12/4(금) 숙제 → 12/7(월)까지 / 격일 월수반 수요일 숙제 → 다음 월요일까지.
const weekStart = (day: string) => {
  const t = Date.parse(`${day}T00:00:00Z`);
  return new Date(t - ((new Date(t).getUTCDay() + 6) % 7) * 86400000).toISOString().slice(0, 10);
};
export function homeworkDeadlineDay(lessonDay: string, classDays: string[]): string {
  const nextDay = new Date(Date.parse(`${lessonDay}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);
  const nextClass = [...classDays].sort().find((d) => d > lessonDay);
  return nextClass && weekStart(nextClass) !== weekStart(lessonDay) && nextClass > nextDay ? nextClass : nextDay;
}
// 기한 안에 냈으면 저장할 제출 시각: 다음 날을 넘겨 냈어도(주 마지막 수업) 별로 인정되게 '다음 날 23:59'로 적어요. 기한이 지났으면 null(지금 시각 그대로).
export function homeworkStampTime(lessonDay: string, classDays: string[], nowMs = Date.now()): string | null {
  const todayKst = new Date(nowMs + 9 * 3600 * 1000).toISOString().slice(0, 10);
  const nextDay = new Date(Date.parse(`${lessonDay}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);
  if (todayKst <= nextDay || todayKst > homeworkDeadlineDay(lessonDay, classDays)) return null;
  return `${nextDay}T14:59:59.000Z`;
}

// 숙제는 언제든 제출할 수 있지만, 수업일 당일 또는 다음 날 제출한 것만 별을 받아요. (주 마지막 수업은 제출할 때 homeworkStampTime으로 맞춰 적어요)
export function isHomeworkStickerEligible(lessonDay: string, submittedAt: string | null | undefined): boolean {
  if (!submittedAt) return false;
  const submitted = Date.parse(submittedAt);
  if (!Number.isFinite(submitted)) return false;
  const submittedDay = new Date(submitted + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const nextDay = new Date(Date.parse(`${lessonDay}T00:00:00Z`) + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return submittedDay === lessonDay || submittedDay === nextDay;
}

export function weekDaysInMonth(cohort: string): (string | null)[][] {
  const match = /^(\d{4})-(\d{2})$/.exec(cohort);
  if (!match) return [];
  const year = Number(match[1]);
  const month = Number(match[2]);
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const firstDow = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const offset = firstDow === 0 || firstDow === 6 ? 0 : (firstDow + 6) % 7;
  const cells: (string | null)[] = [...Array(offset).fill(null)];
  for (let day = 1; day <= last; day++) {
    const dow = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
    if (dow !== 0 && dow !== 6) cells.push(`${cohort}-${String(day).padStart(2, "0")}`);
  }
  while (cells.length % 5) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 5) weeks.push(cells.slice(i, i + 5));
  return weeks;
}

// 스티커판 달력(월~금): 그 달 평일 + 앞달·다음 달로 걸친 수업일까지 (예: 12월반 11/30(월) 개강 → 첫 줄이 11/30부터)
export function weekDaysFor(cohort: string, days: string[]): (string | null)[][] {
  const match = /^(\d{4})-(\d{2})$/.exec(cohort);
  if (!match) return [];
  const monthStart = `${cohort}-01`;
  const monthEnd = `${cohort}-${String(new Date(Date.UTC(Number(match[1]), Number(match[2]), 0)).getUTCDate()).padStart(2, "0")}`;
  const sorted = [...days].filter((d) => isDateInCohort(d, cohort)).sort();
  const start = sorted[0] && sorted[0] < monthStart ? sorted[0] : monthStart;
  const end = sorted.at(-1) && sorted.at(-1)! > monthEnd ? sorted.at(-1)! : monthEnd;
  const cells: (string | null)[] = [];
  for (let d = start; d <= end; d = new Date(Date.parse(`${d}T00:00:00Z`) + 86400000).toISOString().slice(0, 10)) {
    const dow = new Date(`${d}T00:00:00Z`).getUTCDay();
    if (dow === 0 || dow === 6) continue;
    if (cells.length === 0) cells.push(...Array(dow - 1).fill(null));
    cells.push(d);
  }
  while (cells.length % 5) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 5) weeks.push(cells.slice(i, i + 5));
  return weeks;
}

// 달력 칸 날짜 글자: 그 달은 '30', 앞뒤 달은 '11/30'
export const dayNumberLabel = (day: string, cohort: string) =>
  day.startsWith(`${cohort}-`) ? String(Number(day.slice(8, 10))) : `${Number(day.slice(5, 7))}/${Number(day.slice(8, 10))}`;

export function previousMonth(cohort: string) {
  const match = /^(\d{4})-(\d{2})$/.exec(cohort);
  if (!match) return cohort;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 2, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function shiftSchoolDays(days: string[], fromCohort: string, toCohort: string): string[] {
  const match = /^(\d{4})-(\d{2})$/.exec(toCohort);
  if (!match) return [];
  const year = Number(match[1]);
  const month = Number(match[2]);
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const target = new Set<string>();
  for (const source of days) {
    if (!source.startsWith(`${fromCohort}-`)) continue; // 앞뒤 달로 걸친 날은 복사하지 않아요
    const [y, m, d] = source.split("-").map(Number);
    const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    if (weekday === 0 || weekday === 6) continue;
    const occurrence = Math.floor((d - 1) / 7);
    const first = new Date(Date.UTC(year, month - 1, 1));
    const firstMatching = 1 + ((weekday - first.getUTCDay() + 7) % 7);
    const shiftedDay = firstMatching + occurrence * 7;
    if (shiftedDay <= last) target.add(`${toCohort}-${String(shiftedDay).padStart(2, "0")}`);
  }
  return [...target].sort();
}
