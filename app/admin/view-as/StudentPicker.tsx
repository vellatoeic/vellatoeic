"use client";

import { useState } from "react";

export type PickRow = { id: string; name: string; depositor: string; meta: string; klass: string };

// 학생 찾기: 글자를 치는 대로 바로 걸러요 (2026-12-09 Vella: 컴퓨터에서 [찾기]가 안 눌린다고 함 → 버튼 없이 바로 찾기).
// 화면을 옮기지 않아서, 이미 보고 있는 학생 화면으로 되돌아가는 일도 없어요.
export default function StudentPicker({ rows, initial, scope, view }: { rows: PickRow[]; initial: string; scope: string; view: (form: FormData) => Promise<void> }) {
  const [q, setQ] = useState(initial);
  const term = q.replace(/\s/g, "");
  const found = term ? rows.filter((r) => `${r.name} ${r.depositor}`.replace(/\s/g, "").includes(term)) : rows.slice(0, 30);
  const shown = found.slice(0, 100);
  return (
    <section className="card space-y-3">
      <div className="flex gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="학생 이름·입금자로 찾기" autoComplete="off" className="input flex-1 !py-2" aria-label="학생 이름·입금자로 찾기" />
        {q && <button type="button" onClick={() => setQ("")} className="btn-ghost !py-2 text-sm">지우기</button>}
      </div>
      <p className="text-xs text-slate-500">{term ? `'${q.trim()}' ${found.length}명${found.length > shown.length ? ` (앞 ${shown.length}명만 보여요)` : ""}` : `최근 신청 ${found.length}명 · 이름을 치면 바로 찾아요`} · {scope} 납부 완료</p>
      {shown.length === 0 ? (
        <p className="rounded-2xl bg-slate-50 p-4 text-center text-sm text-slate-500">보여줄 학생이 없어요. (납부 완료된 학생만 강의실이 열려요)</p>
      ) : (
        <ul className="divide-y divide-sky-soft">
          {shown.map((a) => (
            <li key={a.id} className="flex items-center gap-3 py-2.5">
              <span className="min-w-0 flex-1">
                <b className="text-sky-ink">{a.name}</b>
                <span className="ml-1.5 text-xs text-slate-400">{a.meta}</span>
                <span className="block truncate text-sm text-slate-600">{a.klass}</span>
              </span>
              <form action={view}>
                <input type="hidden" name="app_id" value={a.id} />
                <button className="btn-ghost shrink-0 !px-4 !py-2 text-sm">이 학생으로 보기</button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
