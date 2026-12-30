import { DESK } from "./config";
// ── 격일반 이어듣기·두 달째 요일 (DB 없이 계산, 서버 판단이 기준) ──
// 지난달 기수 + 같은 이름 + 같은 비밀번호 + 같은 반(시작반/문풀반) 격일반 + 납부 완료 신청이 있으면 '두 달째'.
// - 시작반 격일반 두 달째: 이어듣기 자동(LC 교재만). 기록이 없으면 처음 듣는 과정(교재 3권).
// - 두 달째는 지난달 반대 요일만: 월·수 → 화·목, 화·목 → 월·수 (요일 미지정 'alt'는 제한 없음)
import { booksFor, calcAmount, isAlt, type CourseId, type Pickup, type Track } from "./config";
import type { Application } from "./db";
import { shiftMonth } from "./signupMonths";

const DAY: Partial<Record<Track, string>> = { alt_mw: "월·수", alt_tt: "화·목" };

export function findPrevAlt(found: Application[], pinOk: (a: Application) => boolean, cohort: string, course: CourseId): Application | null {
  const prev = shiftMonth(cohort, -1);
  return found
    .filter((a) => a.cohort === prev && a.course === course && isAlt(a.track) && (a.status === "paid" || a.status === "shipped") && pinOk(a))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))[0] ?? null;
}

export function requiredAltTrack(prev: Pick<Application, "track"> | null): Track | null {
  if (!prev) return null;
  return prev.track === "alt_mw" ? "alt_tt" : prev.track === "alt_tt" ? "alt_mw" : null;
}

// 두 달째인데 지난달과 같은 요일을 고르면 막아요
export function altTrackError(prev: Pick<Application, "track"> | null, chosen: Track): string | null {
  const need = requiredAltTrack(prev);
  if (!need || !isAlt(chosen) || chosen === need) return null;
  return `지난달 ${DAY[prev!.track]}반을 들었다면 이번 달은 ${DAY[need]}반이에요 (두 달 완성 과정). ${DAY[need]}반을 골라 주세요.`;
}

export const NOT_FOUND_NOTICE = "지난달 격일반 기록을 찾지 못했어요. 처음 듣는 과정(교재 3권)으로 신청돼요. 지난달과 다른 비밀번호를 썼다면 지난달 비밀번호로 다시 입력해 주세요.";
// 구글·카카오만 방식: 지난달 신청이 이 로그인에 연결돼 있지 않으면 못 찾아요
export const NOT_FOUND_NOTICE_SOCIAL = "지난달 격일반 기록을 찾지 못했어요. 처음 듣는 과정(교재 3권)으로 신청돼요. 지난달에 이름+비밀번호로 신청했다면 강의실에서 그 신청을 먼저 연결해 주세요.";

// 교재·금액 (서버 판단): 시작반 격일반은 지난달 기록이 있을 때만 이어듣기
export function planBooks(p: { course: CourseId; track: Track; pickup: Pickup; round: 1 | 2; prev: Application | null; wantContinuing: boolean; social?: boolean }) {
  const continuing = p.course === "start" && isAlt(p.track) && !!p.prev;
  const books = booksFor(p.course, p.track, p.round, continuing);
  const notice = p.course === "start" && isAlt(p.track) && p.wantContinuing && !p.prev ? (p.social ? NOT_FOUND_NOTICE_SOCIAL : NOT_FOUND_NOTICE) : null;
  return { continuing, books, amount: calcAmount(books, p.pickup), notice };
}

// 개강 직전 택배 안내: 학생 반 첫 수업일 3일 전부터 마지막 수업일까지
export function lateDeliveryWarning(today: string, first: string | null, last: string | null) {
  if (!first || !last) return false;
  const from = new Date(Date.parse(`${first}T00:00:00Z`) - 3 * 86400000).toISOString().slice(0, 10);
  return today >= from && today <= last;
}
// 일찍 신청한 택배 학생 안내 (2026-12-22 Vella: 개강일 전 일괄 발송 · 발송일은 정해 두지 않아 날짜를 쓰지 않아요). 개강 직전·개강 뒤 신청(위 lateDeliveryWarning)에는 보여주지 않아요.
export const BULK_DELIVERY_TEXT = "교재는 개강일 전에 일괄 발송돼요.";
export const LATE_DELIVERY_TEXT = `지금 신청하면 첫 수업 전에 교재가 도착하기 어려워요 (평일 2~3일). ${DESK} 수령을 추천해요.`;

// ── 이미 들어온 신청 점검 (관리자 '⚠️ 격일반 확인 필요') ──
// 관리자 쪽에서는 비밀번호를 비교할 수 없어서(학생마다 따로 암호화) '같은 이름'으로 지난달 기록을 찾아요.
// 동명이인이면 관리 화면에서 [무시]로 빼요.
export type AltIssue = { app: Application; kind: "weekday" | "noRecord" | "shouldContinue"; text: string; fix: { track?: Track; continuing?: boolean } };

const sameName = (a: Pick<Application, "name">, b: Pick<Application, "name">) => a.name.replace(/\s/g, "") === b.name.replace(/\s/g, "");

export function altIssues(all: Application[], months: string[], ignore: Set<string> = new Set()): AltIssue[] {
  const out: AltIssue[] = [];
  for (const a of all) {
    if (!months.includes(a.cohort) || !isAlt(a.track) || ignore.has(a.id)) continue;
    if (a.status === "refunded" || a.status === "cancelled") continue;
    const prev = findPrevAlt(all.filter((x) => x.id !== a.id && sameName(x, a)), () => true, a.cohort, a.course);
    const need = requiredAltTrack(prev);
    if (need && (a.track === "alt_mw" || a.track === "alt_tt") && a.track !== need) {
      out.push({ app: a, kind: "weekday", text: `요일: ${DAY[need]}반이어야 해요 (지난달 ${DAY[prev!.track]}반)`, fix: { track: need } });
    }
    if (a.course === "start") {
      if (a.continuing && !prev) out.push({ app: a, kind: "noRecord", text: "이어듣기 기록 없음 (교재 3권이어야 해요)", fix: { continuing: false } });
      if (!a.continuing && prev) out.push({ app: a, kind: "shouldContinue", text: "이어듣기 대상 (LC만이면 돼요)", fix: { continuing: true } });
    }
  }
  return out;
}

// 고쳤을 때의 교재·금액. 입금 대기면 새 금액으로, 납부 완료면 금액은 그대로 두고 차이만 보여줘요.
export function altFixResult(a: Application, issue: AltIssue, round: 1 | 2) {
  const track = issue.fix.track ?? a.track;
  const continuing = issue.fix.continuing ?? a.continuing;
  const books = booksFor(a.course, track, round, a.course === "start" && isAlt(track) && continuing);
  const newAmount = calcAmount(books, a.pickup, a.discount);
  const keepAmount = a.status !== "pending";
  return { track, continuing, books, amount: keepAmount ? a.amount : newAmount, diff: newAmount - a.amount, keepAmount };
}

// 시작반 격일반 이어듣기 학생 교재 지참 안내
export const BRING_BOOKS_TEXT = "이번 달은 LC 교재만 새로 받아요. 지난달 개념집과 시작반 RC 교재를 꼭 가져와 주세요!";
