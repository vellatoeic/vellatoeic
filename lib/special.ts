// ── 특강 신청 마감 ──
// 마감 일시를 따로 정하지 않으면 '특강 전날 17:00(한국 시간)'이에요. 마감 전이고 특강 시작 전이어야 신청할 수 있어요.
type DeadlineEvent = { event_date: string; starts_at: string; registration_deadline?: string | null; opens_at?: string | null };

export function defaultDeadline(eventDate: string) {
  const d = new Date(`${eventDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return new Date(`${d.toISOString().slice(0, 10)}T17:00:00+09:00`).toISOString();
}

export const deadlineOf = (e: DeadlineEvent) => e.registration_deadline || defaultDeadline(e.event_date);

export function specialRegistrationOpen(e: DeadlineEvent, nowMs = Date.now()) {
  const start = Date.parse(`${e.event_date}T${e.starts_at.slice(0, 5)}:00+09:00`);
  return specialOpened(e, nowMs) && nowMs < Date.parse(deadlineOf(e)) && nowMs < start;
}
// 신청 오픈 시각(opens_at)이 지났는지. 비어 있으면 공개하면 바로 열려요.
export const specialOpened = (e: { opens_at?: string | null }, nowMs = Date.now()) => !e.opens_at || nowMs >= Date.parse(e.opens_at);
// 아직 안 열린 특강의 안내 (예: "12/14(월) 00:00부터 신청해요"), 열렸으면 null
export const opensLabel = (e: { opens_at?: string | null }, nowMs = Date.now()) => (specialOpened(e, nowMs) ? null : `${kstLabel(e.opens_at!)}부터 신청해요`);

// 예: 10/16(금) 17:00
export function kstLabel(iso: string) {
  const k = new Date(Date.parse(iso) + 9 * 3600 * 1000).toISOString();
  return `${specialDay(k.slice(0, 10))} ${k.slice(11, 16)}`;
}

// 마감 배지: 24시간보다 많이 남으면 마감 일시, 24시간 이내면 'D-1 · n시간 남음', 1시간 이내면 '곧 마감'
export function deadlineBadge(e: DeadlineEvent, nowMs = Date.now()): string | null {
  const left = Date.parse(deadlineOf(e)) - nowMs;
  if (left <= 0) return null;
  if (left <= 3600 * 1000) return "곧 마감";
  if (left <= 24 * 3600 * 1000) return `마감 D-1 · ${Math.floor(left / 3600 / 1000)}시간 남음`;
  return `${kstLabel(deadlineOf(e))} 마감`;
}

// 예: 10/17(토)
export function specialDay(eventDate: string) {
  const [y, m, d] = eventDate.split("-").map(Number);
  return `${m}/${d}(${"일월화수목금토"[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]})`;
}

// 예: 10/17(토) · 10:00~12:00
export function specialWhen(event: { event_date: string; starts_at: string; ends_at: string | null }) {
  const time = event.ends_at ? `${event.starts_at.slice(0, 5)}~${event.ends_at.slice(0, 5)}` : `${event.starts_at.slice(0, 5)} 시작`;
  return `${specialDay(event.event_date)} · ${time}`;
}

// ── 보증금 · 후기 · 정원 ──
// 특강마다 정해요 (SQL 52, [특강 관리]에서 수정): deposit_required = 현장 신청(수강생·비수강생) 보증금 1만 원 · 30분 안 입금,
// review_required = 수강생은 네이버 후기 캡처가 확인돼야 신청(비수강생은 해당 없음), opens_at = 신청 오픈 시각.
// 2026-11-29 Vella: 매달 1회차 = 보증금 / 2회차 = 보증금 없음 + 수강생 후기 + 개강 3주차 월요일 0시 오픈 (초안 기본값 lib/specialDrafts.ts).
// deposit_required가 비어 있는 예전 특강은 날짜 규칙: 2026-11까지 보증금, 12월부터 없음.
// 현장 정원은 특강마다 90명(수강생·비수강생 합쳐서, 불라방은 제한 없음). 남은 자리는 관리 화면에서만 보여요.
export const DEPOSIT_FREE_FROM = "2026-12-01";
export const needsDeposit = (e: { event_date: string; deposit_required?: boolean | null }) => e.deposit_required ?? e.event_date < DEPOSIT_FREE_FROM;
// 모의고사를 보는 특강만 개인번호(답안지 수험번호 칸)를 안내해요
export const isMockSpecial = (e: { title: string }) => e.title.includes("모의고사");
export const SPECIAL_CAPACITY = 90;
type RegLike = { mode: "onsite" | "online"; deposit: string | null };
// 신청 확정: 불라방 · 보증금 확인 · 보증금 없이 받은 현장 신청(deposit 비어 있음, 12월부터) (취소 제외)
export function specialConfirmed(reg: RegLike, eventDate: string) {
  if (reg.deposit === "cancelled") return false;
  if (reg.mode === "online") return true;
  return reg.deposit === "paid" || (reg.deposit == null && eventDate >= DEPOSIT_FREE_FROM);
}
// 현장 자리를 차지하는 신청 수 (취소 제외)
export const onsiteTaken = (regs: RegLike[]) => regs.filter((r) => r.mode === "onsite" && r.deposit !== "cancelled").length;

// ── 지난 특강 다시 보기 ──
// 공식: 종강일까지 / 실제: 그 특강 달 기수의 열람 마감일(until = 다음 달 개강 전날)까지 (lib/viewWindow.ts)
// 불라방 신청자: 특강 전부터 / 현장 신청자: 신청이 확정(보증금 확인 · 12월부터는 바로 확정)된 경우 특강 당일부터. 자동 취소된 신청은 제외.
export function canSeeSpecialMaterials(reg: RegLike, eventDate: string, today: string, until: string) {
  if (today > until) return false;
  if (!specialConfirmed(reg, eventDate)) return false;
  if (reg.mode === "online") return true;
  return eventDate <= today;
}

// 특강 시작 시각(한국 시간)
type StartEvent = { event_date: string; starts_at: string };
export const specialStartMs = (e: StartEvent) => Date.parse(`${e.event_date}T${e.starts_at.slice(0, 5)}:00+09:00`);
// 특강이 시작됐는지 (현장 신청자: 시작 뒤에는 '강의실(CLASSROOM)로 와주세요' 대신 자료·영상 칸)
export const specialStarted = (e: StartEvent, nowMs = Date.now()) => nowMs >= specialStartMs(e);
// 다시 보기 단계: 특강 시작 2시간 뒤부터 '📺 특강 다시 보기' + '📚 지난 특강' 안내
export const REPLAY_AFTER_MS = 2 * 3600 * 1000;
export const specialReplay = (e: StartEvent, nowMs = Date.now()) => nowMs >= specialStartMs(e) + REPLAY_AFTER_MS;
