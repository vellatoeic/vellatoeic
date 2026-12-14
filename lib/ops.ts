// ── 관리 [운영] 화면 규칙: 유입(등록 경로 · 잠재 고객)과 유지(이어 듣기) (DB 없이 · 테스트 tests/ops.test.ts) ──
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

export type OpsApp = { id: string; cohort: string; course: string; track: string; status: string; name: string; created_at: string; student_no?: string | null; account_id?: string | null };
const paidOf = (a: OpsApp) => a.status === "paid" || a.status === "shipped";
// 등록으로 보는 신청: 납부 완료 + 입금 대기 (취소·환불 제외)
const enrolled = (a: OpsApp) => paidOf(a) || a.status === "pending";
export const studentKey = (a: Pick<OpsApp, "name" | "student_no" | "account_id">) => (a.student_no ? `n:${a.student_no}` : a.account_id ? `a:${a.account_id}` : `m:${a.name}`);

// ── 유지: 이어 듣기 ──
// from 달 납부 완료 학생 중 to 달에 신청(납부 완료 · 입금 대기)한 학생 / 안 한 학생. 학생은 개인번호 → 계정 → 이름으로 한 명씩.
export type KeepRow = { from: string; to: string; total: number; stay: number; left: { id: string; name: string; course: string; track: string }[] };
export function keepRow(apps: OpsApp[], from: string, to: string): KeepRow {
  const base = new Map(apps.filter((a) => a.cohort === from && paidOf(a)).map((a) => [studentKey(a), a]));
  const next = new Set(apps.filter((a) => a.cohort === to && enrolled(a)).map(studentKey));
  const left = [...base.entries()].filter(([k]) => !next.has(k)).map(([, a]) => ({ id: a.id, name: a.name, course: a.course, track: a.track }));
  return { from, to, total: base.size, stay: base.size - left.length, left };
}

// ── 유입: 잠재 고객 ──
// special = 특강만 들은 비수강생(prospects) · signup = 카카오·구글로 가입만 하고 교재 신청을 안 한 사람.
// 그 계정(또는 개인번호)에 신청이 생기면 '등록함'으로 자동 표시해요(joinedCohort). 가입만 한 사람은 쌤이 관리하던(메모·상태가 있는) 경우에만 등록 뒤에도 남겨요.
export type LeadStatus = "todo" | "contacted" | "joined" | "pass";
export const LEAD_STATUS: Record<LeadStatus, string> = { todo: "연락 전", contacted: "연락함", joined: "등록함", pass: "관심 없음" };
export type Lead = {
  account_id: string; type: "special" | "signup"; name: string; phone: string | null; news: boolean;
  specials: string[]; via: string[]; since: string; last_login: string | null;
  status: LeadStatus; note: string; joinedCohort: string | null; appId: string | null;
};
export function buildLeads(input: {
  prospects: { account_id: string; student_no: string | null; name: string; phone: string | null; news_opt_in: boolean; created_at: string; id: string }[];
  links: { provider: string; account_id: string; email: string | null; nickname: string | null; created_at: string; last_login_at: string | null }[];
  apps: OpsApp[];
  specialsOf: (prospectId: string) => string[];
  notes: { account_id: string; status: LeadStatus; note: string | null }[];
  skip?: Set<string>; // 관리자 계정 등 빼야 할 계정 번호
}): Lead[] {
  const live = input.apps.filter(enrolled).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const anyByAccount = new Set(input.apps.map((a) => a.account_id).filter(Boolean) as string[]);
  const note = new Map(input.notes.map((n) => [n.account_id, n]));
  const linksOf = (id: string) => input.links.filter((l) => l.account_id === id);
  const last = (id: string) => linksOf(id).map((l) => l.last_login_at ?? "").sort().at(-1) || null;
  const out: Lead[] = [];
  const seen = new Set<string>();
  for (const p of input.prospects) {
    seen.add(p.account_id);
    const app = live.find((a) => a.account_id === p.account_id || (!!p.student_no && a.student_no === p.student_no)) ?? null;
    const n = note.get(p.account_id);
    out.push({
      account_id: p.account_id, type: "special", name: p.name, phone: p.phone, news: p.news_opt_in,
      specials: input.specialsOf(p.id), via: [...new Set(linksOf(p.account_id).map((l) => l.provider))], since: p.created_at, last_login: last(p.account_id),
      status: app ? "joined" : n?.status ?? "todo", note: n?.note ?? "", joinedCohort: app?.cohort ?? null, appId: app?.id ?? null,
    });
  }
  for (const id of [...new Set(input.links.map((l) => l.account_id))]) {
    if (seen.has(id) || input.skip?.has(id)) continue;
    const n = note.get(id);
    const app = live.find((a) => a.account_id === id) ?? null;
    if (anyByAccount.has(id) && !(n && app)) continue; // 신청한 적이 있는 계정은 학생이에요 (관리하던 사람이 등록한 경우만 남김)
    const mine = linksOf(id);
    out.push({
      account_id: id, type: "signup", name: mine.map((l) => l.nickname).find(Boolean) ?? mine.map((l) => l.email).find(Boolean) ?? "(이름 없음)", phone: null, news: false,
      specials: [], via: [...new Set(mine.map((l) => l.provider))], since: mine.map((l) => l.created_at).sort()[0], last_login: last(id),
      status: app ? "joined" : n?.status ?? "todo", note: n?.note ?? "", joinedCohort: app?.cohort ?? null, appId: app?.id ?? null,
    });
  }
  return out.sort((a, b) => b.since.localeCompare(a.since));
}

// 번호 복사는 '벨라토익 소식 받을게요'에 동의한 사람만 (2026-12-14 Vella). 이름 탭 번호, 한 줄에 한 명.
export const leadCopyText = (leads: Pick<Lead, "name" | "phone" | "news">[], fmt: (p: string) => string = (p) => p) =>
  leads.filter((l) => l.news && l.phone).map((l) => `${l.name}\t${fmt(l.phone!)}`).join("\n");
