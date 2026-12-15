"use client";

import { useActionState } from "react";
import { applyCross, cancelCross, type CrossState } from "@/app/crossActions";
import { keep } from "@/lib/keep";

export type CrossDay = { day: string; label: string; mine: string | null; mineLabel: string | null; options: { slot: string; label: string; time: string; open: boolean }[] };

// 날짜마다: 옮겨 갈 시간대 버튼(자리 있으면 누르면 바로 확정) · 이미 신청한 날은 확정 표시 + 취소
export default function CrossForm({ appId, days, homeLabel }: { appId: string; days: CrossDay[]; homeLabel: string }) {
  const [state, action, pending] = useActionState<CrossState, FormData>(applyCross, {});
  return (
    <div className="space-y-2">
      {state.ok && <p className="rounded-2xl bg-emerald-50 px-4 py-3 text-center font-bold text-emerald-700">{state.ok}</p>}
      {state.error && <p className="rounded-2xl bg-red-50 px-4 py-3 text-center font-bold text-red-600">{state.error}</p>}
      {days.map((d) => (
        <div key={d.day} className={`rounded-2xl bg-white px-4 py-3 shadow-[0_2px_0_#d5ecf9] ${d.mine ? "ring-2 ring-emerald-300" : ""}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <b className="font-jua text-lg text-sky-ink">{d.label}</b>
            {d.mine
              ? <span className="rounded-full bg-emerald-100 px-3 py-1 text-sm font-bold text-emerald-700">{d.mineLabel} 교차수강 확정</span>
              : <span className="text-sm text-slate-500">{homeLabel} (원래 시간)</span>}
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {d.options.filter((o) => o.slot !== d.mine).map((o) => (
              <form key={o.slot} onSubmit={keep(action)}>
                <input type="hidden" name="app" value={appId} />
                <input type="hidden" name="day" value={d.day} />
                <input type="hidden" name="slot" value={o.slot} />
                <button disabled={!o.open || pending} className={`rounded-full px-3 py-2 text-sm font-bold ${o.open ? "bg-sky-soft text-sky-ink" : "bg-slate-100 text-slate-400"}`}>
                  {o.label} {o.time} {o.open ? (d.mine ? "로 바꾸기" : "로 신청") : "· 자리 없음"}
                </button>
              </form>
            ))}
            {d.mine && (
              <form action={cancelCross}>
                <input type="hidden" name="app" value={appId} />
                <input type="hidden" name="day" value={d.day} />
                <button className="rounded-full px-3 py-2 text-sm font-bold text-slate-500 underline underline-offset-2">신청 취소 (원래 시간으로)</button>
              </form>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
