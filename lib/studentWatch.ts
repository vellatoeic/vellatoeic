// ── 따로 확인할 학생 (2026-12-30 Vella: 확인할 것이 있는 학생은 신청 관리 맨 위로) ──
// 신청 전에도 이름으로 적어 둬요 (settings student_watch, 이름은 코드에 쓰지 않아요).
// 후기 이벤트 할인 명단(book_promo)과 특이사항이 있는 신청 학생은 자동으로 함께 나와요.
import type { BookPromo } from "./promo";

export const WATCH_KEY = "student_watch";
export type WatchEntry = { cohort: string; name: string; note: string; done?: boolean };
type App = { id: string; name: string; cohort: string; status: string; created_at: string; discount?: number | null; student_no?: string | null };
export type WatchItem<A extends App = App> = { cohort: string; name: string; notes: string[]; app: A | null };

const nk = (s: string) => s.replace(/\s+/g, "");
const same = (a: { cohort: string; name: string }, b: { cohort: string; name: string }) => a.cohort === b.cohort && nk(a.name) === nk(b.name);

export function parseWatch(raw: string): WatchEntry[] {
  try {
    const l = JSON.parse(raw || "[]") as WatchEntry[];
    return Array.isArray(l) ? l.filter((e) => /^\d{4}-\d{2}$/.test(e?.cohort) && typeof e.name === "string" && !!nk(e.name)).map((e) => ({ ...e, note: typeof e.note === "string" ? e.note : "" })) : [];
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
  for (const e of p.list) add(e.cohort, e.name, e.note);
  for (const n of p.promo?.names ?? []) add(p.promo!.cohort, n, `후기 이벤트 ${p.promo!.amount.toLocaleString("ko-KR")}원 할인`);
  for (const a of live) if (p.noteMonths.includes(a.cohort) && a.student_no && p.notes.get(a.student_no)) add(a.cohort, a.name, p.notes.get(a.student_no)!);
  return out.sort((a, b) => Number(!!b.app) - Number(!!a.app) || (b.app?.created_at ?? "").localeCompare(a.app?.created_at ?? ""));
}
