// [불라방] 교재 화면의 기본 목록 (2026-12-30 Vella: 이전 달 학생까지 보여서 혼란스러워요)
// 기본 = 가장 새로운 달 학생 전부 + 이전 달은 아직 처리할 것(미납·발송/수령 전)이 남은 학생만. 끝난 이전 달은 수강 월 칩으로 봐요.
export const YBM_RECENT_DAYS = 7; // 기본 화면에 남겨 두는 인강 '발송 완료' 기간
export const YBM_OLD_DAYS = 60; // [지난 발송 보기]에서 보이는 기간

export function inDefaultView(a: { cohort: string; status: string }, cohorts: string[]) {
  const newest = [...cohorts].sort().at(-1);
  return cohorts.includes(a.cohort) && (a.cohort === newest || a.status !== "shipped");
}

export function showYbmOrder(o: { status: string; shipped_at?: string | null; created_at: string }, old: boolean, now = Date.now()) {
  if (o.status !== "shipped") return true;
  return Date.parse(o.shipped_at ?? o.created_at) > now - (old ? YBM_OLD_DAYS : YBM_RECENT_DAYS) * 86400000;
}
