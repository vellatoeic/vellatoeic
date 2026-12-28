// 데스크 교재 수령 가능 시간 = 학원 운영시간 (2026-12-28 Vella: 평일 8:30~21:30 · 토요일 9:00~18:00, 일요일·공휴일 쉼). 바뀌면 여기만 고쳐요.
// 불라방 데스크 수령 · 현장 미리 받기 · 날짜 다시 고르기에 모두 써요. 쌤이 관리 화면에서 고치는 날짜는 막지 않아요.
import { KR_HOLIDAYS } from "./krHolidays";

const DESK_WEEKDAY = { from: "08:30", to: "21:30" }; // to = 문 닫는 시각
const DESK_SAT = { from: "09:00", to: "18:00" };
export const DESK_HOURS_TEXT = "평일 8:30~21:30 · 토요일 9:00~18:00 (일요일·공휴일은 쉬어요)";
const WEEK = "일월화수목금토";
const dow = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay();

export const deskOpenOn = (day: string) => /^\d{4}-\d{2}-\d{2}$/.test(day) && dow(day) !== 0 && !KR_HOLIDAYS[day];

/** from부터 문 여는 날 n일 */
export function deskOpenDays(from: string, n = 40): string[] {
  const out: string[] = [];
  for (let i = 0; out.length < n && i < 200; i++) {
    const d = new Date(Date.parse(`${from}T00:00:00Z`) + i * 86400000).toISOString().slice(0, 10);
    if (deskOpenOn(d)) out.push(d);
  }
  return out;
}
export const deskDayText = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}(${WEEK[dow(d)]})`;

/** 그날 운영시간 (쉬는 날은 null) */
export const deskHoursOn = (day: string) => (!deskOpenOn(day) ? null : dow(day) === 6 ? DESK_SAT : DESK_WEEKDAY);

/** 그날 30분 간격 수령 시각 (문 닫기 30분 전까지) */
export function deskSlots(day: string): string[] {
  const h = deskHoursOn(day);
  if (!h) return [];
  const min = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  const out: string[] = [];
  for (let m = min(h.from); m <= min(h.to) - 30; m += 30) out.push(`${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
  return out;
}

/** 고른 날짜·시간이 운영시간 안인지 (nowKst = 'YYYY-MM-DDTHH:MM' 한국 시각). 괜찮으면 null */
export function deskTimeError(day: string, time: string, nowKst: string): string | null {
  const h = deskHoursOn(day);
  if (!h) return `데스크는 ${DESK_HOURS_TEXT}. 문 여는 날로 골라 주세요.`;
  if (time < h.from || time >= h.to) return `${deskDayText(day)} 데스크 운영시간(${h.from}~${h.to}) 안에서 골라 주세요.`;
  if (`${day}T${time}` < nowKst) return "이미 지난 시간이에요. 지금 이후로 골라 주세요.";
  return null;
}
export const nowKstMinute = (ms = Date.now()) => new Date(ms + 9 * 3600000).toISOString().slice(0, 16);
