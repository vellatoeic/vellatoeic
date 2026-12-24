"use client";

import Link from "next/link";
import { useActionState, useEffect, useMemo, useState } from "react";
import { grantReplay, removeReplay, type ReplayState } from "@/app/replayActions";

export type Row = {
  id: string; name: string; klass: string; kind: string; applied: string;
  ok: boolean; why: string; took: ("start" | "solve")[]; late: string | null;
  passes: { id: string; course: "start" | "solve"; until: string; untilLabel: string; active: boolean }[];
  history: { cohort: string; text: string; status: string; nameOnly: boolean }[];
};
const LABEL = { start: "시작반", solve: "문풀반" } as const;
type Filter = "all" | "ok" | "has" | "none";

// 학생을 체크해서 수강권 넣기 (2026-12-24 Vella: 직접 학생을 눌러 넣기 · 시작반/문풀반 선택 · 이름을 누르면 수강 이력)
export default function GrantForm({ cohort, month, until, rows }: { cohort: string; month: number; until: string; rows: Row[] }) {
  const [state, action, busy] = useActionState<ReplayState, FormData>(grantReplay, {});
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  useEffect(() => { if (state.ok) setPicked(new Set()); }, [state]); // 넣은 뒤에는 체크를 풀어요
  const count = { all: rows.length, ok: rows.filter((r) => r.ok).length, has: rows.filter((r) => r.passes.length > 0).length, none: rows.filter((r) => r.ok && r.passes.length === 0).length };
  const shown = useMemo(() => {
    const k = q.replace(/\s/g, "");
    return rows.filter((r) => (!k || r.name.replace(/\s/g, "").includes(k)) && (filter === "all" || (filter === "ok" && r.ok) || (filter === "has" && r.passes.length > 0) || (filter === "none" && r.ok && r.passes.length === 0)));
  }, [rows, q, filter]);
  const toggle = (id: string) => setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const allShown = shown.length > 0 && shown.every((r) => picked.has(r.id));
  const chip = (on: boolean) => `rounded-full px-3 py-1.5 text-sm font-bold ${on ? "bg-sky-deep text-white" : "bg-white text-sky-ink ring-1 ring-sky-main"}`;

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="cohort" value={cohort} />
      {[...picked].map((id) => <input key={id} type="hidden" name="app" value={id} />)}

      <div className="flex flex-wrap items-center gap-2">
        {([["all", "전체"], ["ok", "대상"], ["none", "대상 · 아직 없음"], ["has", "수강권 있음"]] as [Filter, string][]).map(([k, t]) => (
          <button key={k} type="button" onClick={() => setFilter(k)} className={chip(filter === k)}>{t} {count[k]}</button>
        ))}
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="이름 찾기" className="input !w-36 !py-1.5 text-sm" />
      </div>

      <div className="card sticky top-2 z-10 space-y-2 !p-3">
        <div className="flex flex-wrap items-end gap-2">
          <label><span className="label">끝나는 날</span><input type="date" name="until" defaultValue={until} required className="input !w-44 !py-2" /></label>
          <button name="course" value="start" disabled={busy || picked.size === 0} className="btn !py-2 !text-sm disabled:opacity-40">{month}월 시작반 넣기</button>
          <button name="course" value="solve" disabled={busy || picked.size === 0} className="btn !py-2 !text-sm disabled:opacity-40">{month}월 문풀반 넣기</button>
          <span className="text-sm font-bold text-sky-ink">체크 {picked.size}명</span>
          {picked.size > 0 && <button type="button" onClick={() => setPicked(new Set())} className="text-xs text-slate-500 underline">체크 풀기</button>}
        </div>
        <label className="flex items-center gap-1.5 text-xs text-slate-500"><input type="checkbox" name="force" value="1" />조건이 아니어도 넣기 (단과 · 주 2일 한 달만 들은 학생)</label>
        {state.ok && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-700">{state.ok}</p>}
        {state.error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-bold text-red-600">{state.error}</p>}
      </div>

      <div className="card overflow-x-auto !p-0">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-sky-soft text-left text-xs text-slate-500">
            <tr>
              <th className="w-10 px-3 py-2"><input type="checkbox" aria-label="보이는 학생 모두" checked={allShown} onChange={() => setPicked((p) => { const n = new Set(p); for (const r of shown) if (allShown) n.delete(r.id); else n.add(r.id); return n; })} /></th>
              <th className="px-2 py-2">학생 (누르면 수강 이력)</th><th className="px-2 py-2">{month}월 수강</th><th className="px-2 py-2">대상</th><th className="px-2 py-2">수강권</th>
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 && <tr><td colSpan={5} className="px-3 py-6 text-center text-slate-400">해당하는 학생이 없어요.</td></tr>}
            {shown.map((r) => (
              <tr key={r.id} className={`border-t border-sky-soft align-top ${picked.has(r.id) ? "bg-sky-soft/50" : ""}`}>
                <td className="px-3 py-2"><input type="checkbox" aria-label={r.name} checked={picked.has(r.id)} onChange={() => toggle(r.id)} /></td>
                <td className="px-2 py-2">
                  <details>
                    <summary className="cursor-pointer font-bold text-sky-ink">{r.name} <span className="text-xs font-normal text-slate-400">{r.applied} 신청</span></summary>
                    <ul className="mt-1 space-y-0.5 text-xs text-slate-600">
                      {r.history.map((h, i) => (
                        <li key={i}><b className="text-sky-ink">{h.cohort}</b> {h.text} · {h.status}{h.nameOnly && <span className="text-amber-600"> (이름만 같음 · 동명이인일 수 있어요)</span>}</li>
                      ))}
                      <li><Link href={`/admin/students/${r.id}`} className="text-sky-deep underline">출석·숙제까지 자세히 보기</Link></li>
                    </ul>
                  </details>
                </td>
                <td className="px-2 py-2 text-slate-600">{r.klass}<span className="text-slate-400"> · {r.kind}</span>{r.late && <span className="block text-xs text-amber-600">중간 등록 ({r.late} 신청)</span>}</td>
                <td className="px-2 py-2"><span className={`rounded-full px-2 py-0.5 text-xs font-bold ${r.ok ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{r.ok ? "대상" : "대상 아님"}</span><span className="block text-xs text-slate-400">{r.why}</span></td>
                <td className="px-2 py-2">
                  {r.passes.length === 0 ? <span className="text-xs text-slate-300">없음</span> : r.passes.map((p) => (
                    <span key={p.id} className="mb-1 flex items-center gap-1.5">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${p.active ? "bg-sky-deep text-white" : "bg-slate-200 text-slate-500"}`}>{LABEL[p.course]}</span>
                      <span className="text-xs text-slate-600">{p.untilLabel}까지{p.active ? "" : " · 끝남"}</span>
                      <button formAction={removeReplay} name="pass" value={p.id} formNoValidate className="text-xs text-red-500 underline">빼기</button>
                    </span>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </form>
  );
}
