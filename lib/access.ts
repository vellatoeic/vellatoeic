import "server-only";
import { TRACK_PARTS, isAlt, type TimeSlot } from "./config";
import type { Application, LcAudio, Lecture } from "./db";

// ── 열람 권한은 모두 여기서 판단해요 (자동 테스트: tests/access.test.ts) ──
// 시간대(오전/저녁)로는 막지 않아요. 같은 반 수업은 오전·저녁 교차 수강이 가능해요.

// 환불·삭제된 신청은 로그인부터 막아요.
// 환불·취소된 신청은 로그인·중복 검사·명단·집계 어디에도 넣지 않아요
export const isActive = (a: Application) => a.status !== "refunded" && a.status !== "cancelled";

// 납부가 확인된 신청만 강의실 이용 가능 (입금 대기·환불 X)
export const canWatch = (a: Application) => a.status === "paid" || a.status === "shipped";

// 강의의 수업 날짜: 저장된 날짜, 없으면 올린 날(한국 날짜)
export const lectureDay = (l: Pick<Lecture, "class_day" | "created_at">) =>
  l.class_day ?? new Date(Date.parse(l.created_at) + 9 * 3600 * 1000).toISOString().slice(0, 10);

// 반별 수업일: 신청 id → 그 학생 반의 수업일 목록 (격일반 회차 판단용). 화면·주소 검사에서 넘겨요.
export type ClassDays = Map<string, string[]> | Record<string, string[]>;
const daysOf = (days: ClassDays | undefined, id: string) => (days instanceof Map ? days.get(id) : days?.[id]);

// 이 신청으로 볼 수 있는 강의인지: 같은 기수 + 같은 반(속성반은 시작·문풀 모두) + 수강 과목(RC/LC)
// + 격일반(월수반·화목반)은 자기 회차만: 강의의 수업 날짜가 그 학생 반 수업일이어야 해요 (2026-11-29 Vella: 돈을 내고 신청한 그 반 수업만).
//   격일반인데 수업일을 못 받으면(days 없음) 막아요 — 모르면 안 보여주는 쪽이 규칙에 맞아요.
export function covers(a: Application, l: Lecture, days?: ClassDays) {
  const courseAccess = a.course === l.course || (a.course === "intensive" && (l.course === "start" || l.course === "solve"));
  if (!(canWatch(a) && a.cohort === l.cohort && courseAccess && TRACK_PARTS[a.track].includes(l.part))) return false;
  if (!isAlt(a.track)) return true;
  return !!daysOf(days, a.id)?.includes(lectureDay(l));
}

// 강의 주소(/class/강의id)로 바로 들어와도 이 판단으로 막아요.
export function canOpenLecture(apps: Application[], lecture: Lecture | null, days?: ClassDays) {
  return !!lecture && apps.some((a) => covers(a, lecture, days));
}

// 라이브 입장 버튼이 연결할 링크: 이 신청이 볼 수 있는 강의 중 고른 시간대(또는 구분 없는) 가장 최근 것
// today를 주면 그날 수업 강의만 (2026-12-22 Vella: 라이브는 무조건 당일 방송 — 오늘 링크가 아직 없으면 '라이브 곧 시작', 어제 강의로 보내지 않아요)
export function liveLinkFor(a: Application, lectures: Lecture[], slot: TimeSlot, days?: ClassDays, today?: string) {
  return lectures
    .filter((l) => covers(a, l, days) && (!l.slot || l.slot === slot) && (!today || lectureDay(l) === today))
    .sort((x, y) => y.created_at.localeCompare(x.created_at))[0] ?? null;
}

// 신청 교재에 들어 있는 LC 교재 (RC 단과는 없어서 음원도 안 보여요)
export function audioBooksFor(a: Application): LcAudio["book"][] {
  return canWatch(a) ? a.books.filter((b): b is LcAudio["book"] => b === "lc1" || b === "lc2") : [];
}

// LC 음원을 받을 수 있는지: 같은 기수 + 신청 교재에 그 LC 교재 + 본인 반 다운로드 기간 안
export function canDownloadAudio(
  apps: Application[],
  audio: LcAudio,
  periodOf: (a: Application) => { start: string; end: string } | null,
  today: string,
) {
  return apps.some((a) => {
    if (a.cohort !== audio.cohort || !audioBooksFor(a).includes(audio.book)) return false;
    const p = periodOf(a);
    return !!p && today >= p.start && today <= p.end;
  });
}

// 로그인: 이름·비밀번호가 맞는 신청 중 환불·취소되지 않은 것만. 없으면 안내 문구를 돌려줘요.
// 취소된 신청만 있으면 그 신청 화면(취소 안내)으로 보내도록 cancelledId를 돌려줘요.
export function loginApps(found: Application[], pinMatches: (a: Application) => boolean): { apps?: Application[]; error?: string; cancelledId?: string } {
  const matched = found.filter(pinMatches);
  const active = matched.filter(isActive);
  if (active.length > 0) return { apps: active };
  const cancelled = matched.filter((a) => a.status === "cancelled").sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  if (cancelled) return { error: "신청이 취소됐어요.", cancelledId: cancelled.id };
  if (found.length === 0 || matched.length > 0) return { error: "수강 정보가 없어요. Vella쌤에게 문의해 주세요." };
  return { error: "이름 또는 비밀번호가 맞지 않아요." };
}
