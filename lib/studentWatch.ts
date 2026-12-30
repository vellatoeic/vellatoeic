// ── 따로 확인할 학생 (2026-12-30 Vella: 확인할 것이 있는 학생은 신청 관리 맨 위로) ──
// 신청 전에도 이름으로 적어 둬요 (settings student_watch, 이름은 코드에 쓰지 않아요).
// 후기 이벤트 할인 명단(book_promo)과 특이사항이 있는 신청 학생은 자동으로 함께 나와요.
import type { BookPromo } from "./promo";
import { isTimeSlot, type TimeSlot } from "./config";

export const WATCH_KEY = "student_watch";
export type WatchEntry = { cohort: string; name: string; note: string; done?: boolean; cross?: TimeSlot; noted?: boolean /* 학생 특이사항에 옮겨 적음 */ };
type App = { id: string; name: string; cohort: string; status: string; created_at: string; discount?: number | null; student_no?: string | null };
export type WatchItem<A extends App = App> = { cohort: string; name: string; notes: string[]; app: A | null; cross?: TimeSlot };

const nk = (s: string) => s.replace(/\s+/g, "");
const same = (a: { cohort: string; name: string }, b: { cohort: string; name: string }) => a.cohort === b.cohort && nk(a.name) === nk(b.name);

export function parseWatch(raw: string): WatchEntry[] {
  try {
    const l = JSON.parse(raw || "[]") as WatchEntry[];
    return Array.isArray(l) ? l.filter((e) => /^\d{4}-\d{2}$/.test(e?.cohort) && typeof e.name === "string" && !!nk(e.name)).map((e) => ({ ...e, note: typeof e.note === "string" ? e.note : "", cross: isTimeSlot(e.cross ?? "") ? e.cross : undefined })) : [];
  } catch { return []; }
}
// 같은 달·같은 이름은 하나만 (다시 적으면 메모가 바뀌고 '확인 끝'이 풀려요)
export const putWatch = (list: WatchEntry[], e: WatchEntry): WatchEntry[] => [...list.filter((x) => !same(x, e)), e];

/** 맨 위 상자에 보여줄 학생: 신청이 들어온 학생이 먼저, 그 안에서 최신 신청이 위. 지난 달·확인 끝은 빼요 */
export function watchItems<A extends App>(p: { list: WatchEntry[]; promo: BookPromo | null; notes: Map<string, string>; apps: A[]; month: string; noteMonths: string[] }): WatchItem<A>[] {
  const live = p.apps.filter((a) => a.status !== "cancelled" && a.status !== "refunded");
  const out: WatchItem<A>[] = [];
  const add = (cohort: string, name: string, note: string) => {
    if (cohort < p.month || p.list.some((e) => e.done && same(e, { cohort, name }))) return;
    let it = out.find((x) => same(x, { cohort, name }));
    if (!it) out.push((it = { cohort, name, notes: [], app: live.filter((a) => same(a, { cohort, name })).sort((a, b) => b.created_at.localeCompare(a.created_at))[0] ?? null }));
    if (note && !it.notes.includes(note)) it.notes.push(note);
  };
  for (const e of p.list) { add(e.cohort, e.name, e.note); const it = out.find((x) => same(x, e)); if (it) it.cross = e.cross; }
  for (const n of p.promo?.names ?? []) add(p.promo!.cohort, n, out.find((x) => same(x, { cohort: p.promo!.cohort, name: n }))?.notes.some((t) => t.includes("후기 이벤트")) ? "" : `후기 이벤트 ${p.promo!.amount.toLocaleString("ko-KR")}원 할인`);
  for (const a of live) if (p.noteMonths.includes(a.cohort) && a.student_no && p.notes.get(a.student_no)) {
    // 이미 위에 적힌 줄은 빼고 (적어 둔 내용이 특이사항에 옮겨진 뒤 두 번 보이지 않게)
    const shown = out.find((x) => same(x, a))?.notes ?? [];
    const rest = p.notes.get(a.student_no)!.split("\n").filter((l) => l.trim() && !shown.some((t) => t.split("\n").includes(l)));
    add(a.cohort, a.name, rest.length ? `특이사항: ${rest.join("\n")}` : "");
  }
  return out.sort((a, b) => Number(!!b.app) - Number(!!a.app) || (b.app?.created_at ?? "").localeCompare(a.app?.created_at ?? ""));
}

/** 신청이 들어온 학생: 적어 둔 내용을 학생 특이사항(개인번호별)에 한 번만 옮겨 적어요. 이미 있는 글은 지우지 않고 아래에 더해요 */
export function notesToCopy(list: WatchEntry[], apps: App[], current: Map<string, string>): { no: string; note: string; entry: WatchEntry }[] {
  const out: { no: string; note: string; entry: WatchEntry }[] = [];
  for (const e of list) {
    if (e.noted || !e.note.trim()) continue;
    const nos = [...new Set(apps.filter((a) => a.status !== "cancelled" && a.status !== "refunded" && same(a, e)).map((a) => a.student_no))];
    if (nos.length !== 1 || !nos[0]) continue; // 같은 이름이 두 명이면 옮기지 않아요
    const old = out.filter((x) => x.no === nos[0]).at(-1)?.note ?? current.get(nos[0]) ?? "";
    out.push({ no: nos[0], entry: e, note: (old.split("\n").includes(e.note.trim()) ? old : [old, e.note.trim()].filter(Boolean).join("\n")).slice(0, 500) });
  }
  return out;
}

// ── 첫 주 교차수강 안내 팝업 (2026-12-30 Vella): 첫 주에 다른 시간대로 오고 싶다고 미리 말한 학생에게 등록이 끝난 뒤 알려요 ──
export const givenName = (n: string) => (/^[가-힣]{3,4}$/.test(n) ? n.slice(n.length === 4 ? 2 : 1) : n);
/** 첫 수업이 있는 주(월~일)의 수업일 */
export function firstWeek(days: string[]): string[] {
  const d = [...new Set(days)].sort();
  if (d.length === 0) return [];
  const t = Date.parse(`${d[0]}T00:00:00Z`), end = new Date(t + ((7 - new Date(t).getUTCDay()) % 7) * 86400000).toISOString().slice(0, 10);
  return d.filter((x) => x <= end);
}
/** 아직 신청할 수 있는데 신청하지 않은 첫 주 수업일 (전날까지 신청) */
export const inviteDays = (days: string[], taken: Set<string>, today: string) => firstWeek(days).filter((d) => d > today && !taken.has(d));
