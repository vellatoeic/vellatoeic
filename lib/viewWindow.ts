// ── 강의·특강 열람 기간 (DB 없이 계산) ──
// 공식 규칙(학생 안내·FAQ): 정규 강의와 특강 다시보기 모두 '종강일까지'.
// 실제 열람: 종강일에 자동 연장 공지를 띄우고 '다음 달 첫 수업일(시작반 종합반) 전날'까지 열어 둬요.
// 다음 달 수업일이 없으면 그 기수 마지막 수업일 + 7일까지.
// 종강일 = 학생 반 마지막 수업일(격일반은 8회차). 신청이 여러 개면 가장 늦은 종강일.

export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

// 그 기수 실제 열람 마감일
export function viewUntil(nextFirstDay: string | null, lastClassDays: string[]): string {
  if (nextFirstDay) return addDays(nextFirstDay, -1);
  const last = [...lastClassDays].sort().at(-1);
  return last ? addDays(last, 7) : "9999-12-31";
}

// 강의·자료 열람 마감(2026-12-26 Vella: 연장권을 산 학생이 있어서 다른 학생은 종강일까지만): 그 기수 종강일(모든 반 중 가장 늦은 마지막 수업일).
// 수업일을 모르면 예전 계산값(fallback)을 써요.
export const lectureUntil = (lastClassDays: string[], fallback: string) => [...lastClassDays].filter(Boolean).sort().at(-1) ?? fallback;

// 열람 연장권(2026-12-24 Vella: 연장권을 신청한 학생만 더 늦게까지): 학생별 날짜가 기수 마감일보다 늦을 때만 그 날짜로
export const extendedUntil = (until: string, ext?: string | null) => (ext && /^\d{4}-\d{2}-\d{2}$/.test(ext) && ext > until ? ext : until);

// 관리자 [연장권 주기] (2026-12-31 Vella): 기본 날짜 = 종강일에서 4주 뒤 (12/24 종강 → 1/21, 12월 14명과 같은 기준)
export const EXTEND_DAYS = 28;
export const defaultExtend = (until: string) => addDays(until, EXTEND_DAYS);
// 연장 날짜를 저장할 값으로: 종강일보다 뒤, 1년 안만. LC 음원도 같은 날짜로(따로 더 늦게 열어 준 음원 날짜가 있으면 그대로 둬요)
export function extendPatch(a: { view_extended_until?: string | null; audio_extended_until?: string | null }, until: string, day: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(`${day}T00:00:00Z`)) || day <= until || day > addDays(until, 366)) return null;
  const own = a.audio_extended_until && a.audio_extended_until !== a.view_extended_until ? a.audio_extended_until : null;
  return { view_extended_until: day, audio_extended_until: own && own > day ? own : day };
}
// 연장권 빼기: 연장권과 같은 날짜로 열려 있던 음원만 함께 되돌려요
export const extendOff = (a: { view_extended_until?: string | null; audio_extended_until?: string | null }) => ({
  view_extended_until: null,
  ...(a.audio_extended_until && a.audio_extended_until === a.view_extended_until ? { audio_extended_until: null } : {}),
});

export const viewOpen = (until: string, today: string) => today <= until;

// ── 권한 오픈: 개강일 오전 9시 (2026-11-27 Vella: 첫 수업 10시보다 1시간 전) ──
// 개강일 = 그 기수 가장 이른 수업일(일정표). 이 시각 전에는 납부를 마친 '예비수강생'이라도
// 강의 목록·강의 주소·라이브 링크·LC 음원이 열리지 않아요. 지난달 강의는 다음 달 개강일 0시에 닫혀요(viewUntil).
export const OPEN_HOUR = 9;
export const openAtOf = (firstDay: string | null | undefined) => (firstDay ? `${firstDay}T${String(OPEN_HOUR).padStart(2, "0")}:00:00+09:00` : null);
// 개강 시각을 모르면(수업일 없음·계산 실패) 막지 않아요
export const isOpened = (openAt: string | null | undefined, nowMs = Date.now()) => !openAt || nowMs >= Date.parse(openAt);
// 지금 강의를 볼 수 있는지: 개강일 9시 ~ 열람 마감일
export const canViewNow = (w: { until: string; openAt?: string | null } | undefined, today: string, nowMs = Date.now()) =>
  !!w && isOpened(w.openAt, nowMs) && viewOpen(w.until, today);
// 예: 12/1(화) 오전 9시
export const openLabel = (openAt: string) => `${dayLabelKo(openAt.slice(0, 10))} 오전 ${OPEN_HOUR}시`;

// 강의실에서 강의를 읽을 기수: 오늘 열람 가능한 신청(개강일 9시부터, 종강 후 다음 달 개강 전날까지 연장 포함)의 기수만
// (마감일을 모르는 신청은 닫힌 것으로 봐요. 강의실 화면의 viewable과 같은 규칙)
export function viewableCohorts(apps: { id: string; cohort: string }[], windows: Map<string, { until: string; openAt?: string | null }>, today: string, nowMs = Date.now()): string[] {
  return [...new Set(apps.filter((a) => canViewNow(windows.get(a.id), today, nowMs)).map((a) => a.cohort))].sort();
}

// 종강일 연장 공지·안내 단계: before(종강일 전) / endDay(종강일 당일) / extended(종강일 다음 날 ~ 마감일) / closed(마감 후)
export function viewPhase(end: string, until: string, today: string): "before" | "endDay" | "extended" | "closed" {
  if (today > until) return "closed";
  if (today > end) return "extended";
  if (today === end) return "endDay";
  return "before";
}

// 종강일 자동 연장 팝업: 종강일 당일 00:00 ~ 마감일
export const courseEndPopupOpen = (end: string, until: string, today: string) => today >= end && today <= until;

// 예: 11/1(일)
export const dayLabelKo = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}(${"일월화수목금토"[new Date(`${d}T00:00:00Z`).getUTCDay()]})`;
