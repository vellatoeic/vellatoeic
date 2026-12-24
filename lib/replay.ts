// ── 지난달 다시보기 수강권 (SQL 140, 2026-12-24 Vella) ──
// 쌤이 학생을 골라 '○월 시작반/문풀반 다시보기'를 넣어 줘요. 수강권이 있으면 그 달 그 반 강의를 끝나는 날까지 계속 봐요.
// 원래 열람 기간(다음 달 개강 전날까지)과 겹쳐서 종강일 다음 날부터 끊기지 않아요. 열리는 것은 강의 영상만(숙제·출석·음원·자료 X).
// 대상: 그 달 주 4일반(종합반·속성반)을 들은 학생. 주 2일(격일)반은 두 달을 모두 들어야 해요. 단과는 대상이 아니에요.
import { TRACK_PARTS, isAlt, type CourseId, type Part, type Track } from "./config";
import { shiftMonth } from "./signupMonths";

export const REPLAY_FROM = "2026-12"; // 이 달 강의부터 수강권을 운영해요 (그 전 달은 안내·넣기 모두 없음)
export type ReplayCourse = "start" | "solve";
export const REPLAY_COURSES: ReplayCourse[] = ["start", "solve"];
export const isReplayCourse = (v: string): v is ReplayCourse => v === "start" || v === "solve";
export type ReplayPass = { id: string; app_id: string; cohort: string; course: ReplayCourse; until: string; created_at: string };
export type ReplayApp = { id: string; cohort: string; course: CourseId; track: Track; status: string };

const paid = (a: Pick<ReplayApp, "status">) => a.status === "paid" || a.status === "shipped";

// 그 신청으로 들은 반 (속성반은 시작반 + 문풀반)
export const tookCourses = (a: Pick<ReplayApp, "course">): ReplayCourse[] => (a.course === "intensive" ? ["start", "solve"] : [a.course]);

// 수강권 대상인지: a = 다시 볼 달의 신청, before = 같은 학생의 그 앞 달 신청들
export function replayEligible(a: ReplayApp, before: ReplayApp[]): { ok: boolean; why: string } {
  if (!paid(a)) return { ok: false, why: "납부 완료가 아니에요" };
  if (isAlt(a.track)) {
    const two = before.some((b) => paid(b) && b.cohort === shiftMonth(a.cohort, -1) && b.course === a.course && isAlt(b.track));
    return two ? { ok: true, why: "주 2일 · 두 달 완강" } : { ok: false, why: "주 2일반은 두 달을 모두 들어야 해요" };
  }
  if (a.track === "all") return { ok: true, why: "주 4일 완강" };
  return { ok: false, why: "RC·LC 단과는 대상이 아니에요" };
}

export const passActive = (p: Pick<ReplayPass, "until">, today: string) => today <= p.until;

// 이 수강권으로 볼 수 있는 강의인지: 수강권의 달·반 + 그 신청이 들은 과목(RC/LC) + 끝나는 날 전
export function passCovers(p: ReplayPass, a: ReplayApp | undefined, l: { cohort: string; course: CourseId; part: Part }, today: string) {
  return !!a && a.id === p.app_id && paid(a) && passActive(p, today) && l.cohort === p.cohort && l.course === p.course && TRACK_PARTS[a.track].includes(l.part);
}
export function canReplay(passes: ReplayPass[], apps: ReplayApp[], l: { cohort: string; course: CourseId; part: Part } | null, today: string) {
  return !!l && passes.some((p) => passCovers(p, apps.find((a) => a.id === p.app_id), l, today));
}

// 끝나는 날 기본값 = 다음 달 종강일(모든 반 중 가장 늦은 마지막 수업일). 수업일을 모르면 비워 둬요.
export const defaultUntil = (nextMonthLastDays: string[]) => nextMonthLastDays.filter(Boolean).sort().at(-1) ?? "";

// 수강권이 없는 학생에게 보여줄 '구매 안내'의 달: 수업 기수의 지난달에 납부 완료 신청이 있고 그 달 수강권이 없을 때
export function teaserCohort(apps: ReplayApp[], passes: ReplayPass[], classCohort: string, today: string): string | null {
  const prev = shiftMonth(classCohort, -1);
  if (prev < REPLAY_FROM) return null;
  if (!apps.some((a) => paid(a) && a.cohort === prev)) return null;
  return passes.some((p) => p.cohort === prev && passActive(p, today)) ? null : prev;
}

// 관리 화면에서 넣을 달: 수업 기수가 종강했으면(오늘 ≥ 마지막 수업일) 그 달, 아니면 그 앞 달
export function grantCohorts(classCohort: string, classEnded: boolean): string[] {
  return [...new Set([shiftMonth(classCohort, -1), ...(classEnded ? [classCohort] : [])])].filter((c) => c >= REPLAY_FROM).sort().reverse();
}
