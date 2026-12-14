// ── 관리 [운영] 화면 집계 (DB 없이 · 테스트 tests/ops.test.ts) ──
import { HEARD_ETC, HEARD_FROM } from "./config";

// '벨라토익을 어떻게 알고 왔나요?' 집계: 학생마다 ', '로 이은 글(예: "인스타그램, 친구·지인 추천, 기타: 현수막").
// 선택지마다 고른 학생 이름(여러 개 고르면 여러 곳에), 기타는 적은 글과 함께. 많은 순서.
export type HeardRow = { label: string; names: string[]; notes: string[] };
export function heardTally(rows: { name: string; heard_from?: string | null }[]): { answered: number; rows: HeardRow[] } {
  const map = new Map<string, HeardRow>([...HEARD_FROM, HEARD_ETC].map((l) => [l, { label: l, names: [], notes: [] }]));
  let answered = 0;
  for (const r of rows) {
    const picks = (r.heard_from ?? "").split(", ").map((x) => x.trim()).filter(Boolean);
    if (picks.length === 0) continue;
    answered += 1;
    for (const p of picks) {
      const etc = p === HEARD_ETC || p.startsWith(`${HEARD_ETC}:`);
      const row = map.get(etc ? HEARD_ETC : p);
      if (!row) continue; // 예전 선택지는 세지 않아요
      row.names.push(r.name);
      const note = etc ? p.slice(HEARD_ETC.length + 1).trim() : "";
      if (note && note !== "-") row.notes.push(`${r.name}: ${note}`);
    }
  }
  const order = [...HEARD_FROM, HEARD_ETC] as string[];
  return { answered, rows: [...map.values()].sort((a, b) => b.names.length - a.names.length || order.indexOf(a.label) - order.indexOf(b.label)) };
}

// 달별 수강 인원: 납부 완료(paid·shipped) 신청을 학생 단위로 세요. 이어 듣는 학생 = 바로 앞 달에도 납부 완료였던 학생.
export type OpsApp = { cohort: string; kind: string; course: string; status: string; name: string; student_no?: string | number | null; account_id?: string | null };
const paidOf = (a: OpsApp) => a.status === "paid" || a.status === "shipped";
export const studentKey = (a: OpsApp) => (a.student_no ? `n:${a.student_no}` : a.account_id ? `a:${a.account_id}` : `m:${a.name}`);
export type MonthRow = { cohort: string; total: number; onsite: number; online: number; start: number; solve: number; intensive: number; again: number | null; fresh: number | null; pending: number; refunded: number };
export function monthRows(cohorts: string[], apps: OpsApp[], prevOf: (cohort: string) => string): MonthRow[] {
  const keysOf = (c: string) => new Set(apps.filter((a) => a.cohort === c && paidOf(a)).map(studentKey));
  return cohorts.map((cohort) => {
    const mine = apps.filter((a) => a.cohort === cohort);
    const paid = mine.filter(paidOf);
    const students = new Map(paid.map((a) => [studentKey(a), a]));
    const list = [...students.values()];
    const prev = keysOf(prevOf(cohort));
    const known = apps.some((a) => a.cohort === prevOf(cohort));
    const again = [...students.keys()].filter((k) => prev.has(k)).length;
    return {
      cohort, total: list.length,
      onsite: list.filter((a) => a.kind === "onsite").length, online: list.filter((a) => a.kind === "online").length,
      start: list.filter((a) => a.course === "start").length, solve: list.filter((a) => a.course === "solve").length, intensive: list.filter((a) => a.course === "intensive").length,
      again: known ? again : null, fresh: known ? list.length - again : null,
      pending: mine.filter((a) => a.status === "pending").length, refunded: mine.filter((a) => a.status === "refunded").length,
    };
  });
}
