"use client";

import { startTransition, useActionState, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { NO_SHOW_MAX, dayRanges } from "@/lib/dayRanges";
import { applyCross, type CrossState } from "@/app/crossActions";

export type CrossDay = { day: string; label: string; mine: string | null; options: { slot: string; label: string; time: string; open: boolean }[] };

const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const DAY = 86400000;
const short = (label: string) => label.replace("반", ""); // 달력 칸: 저녁반 → 저녁

// 달력에서 날짜(여러 날 가능)를 고르고 → 시간대를 누르면 바로 확정 (2026-12-30 Vella: 날짜마다 버튼이 늘어서 복잡해요)
export default function CrossForm({ appId, days, title, homeLabel, online = false, missed = 0 }: { online?: boolean; missed?: number; appId: string; days: CrossDay[]; title: string; homeLabel: string }) {
  const [state, action, pending] = useActionState<CrossState, FormData>(applyCross, {});
  const [ask, setAsk] = useState<string | null>(null); // 현장: 신청 전에 한 번 더 다짐받는 창
  const blocked = missed >= NO_SHOW_MAX;
  const [picked, setPicked] = useState<string[]>([]);
  useEffect(() => { if (state.ok || state.error) setPicked([]); }, [state]);

  const byDay = new Map(days.map((d) => [d.day, d]));
  const at = (d: string) => Date.parse(`${d}T00:00:00Z`);
  const weekend = days.some((d) => [0, 6].includes(new Date(at(d.day)).getUTCDay()));
  const cols = weekend ? 7 : 5;
  const monday = (t: number) => t - ((new Date(t).getUTCDay() + 6) % 7) * DAY;
  const weeks: string[][] = [];
  for (let t = monday(at(days[0].day)); t <= at(days.at(-1)!.day); t += 7 * DAY) weeks.push(Array.from({ length: cols }, (_, i) => iso(t + i * DAY)));

  const sel = picked.map((d) => byDay.get(d)!).filter(Boolean);
  const toggle = (d: string) => setPicked((l) => (l.includes(d) ? l.filter((x) => x !== d) : [...l, d].sort()));
  const send = (slot: string) => {
    setAsk(null);
    const fd = new FormData();
    fd.set("app", appId); fd.set("slot", slot);
    for (const d of picked) fd.append("day", d);
    startTransition(() => action(fd));
  };
  const box = "flex min-h-[60px] w-full items-center justify-between rounded-2xl px-4 py-3 text-left font-bold transition disabled:opacity-50";

  return (
    <div className="space-y-3">
      {state.ok && <p role="status" className="rounded-2xl bg-emerald-50 px-4 py-3 text-center font-bold text-emerald-700">{state.ok}</p>}
      {state.error && <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-center font-bold text-red-600">{state.error}</p>}
      {blocked && <p role="alert" className="note-strong text-center"><b>이번 달 현장 교차수강은 신청할 수 없어요.</b><br />신청하고 오지 않은 날이 {missed}번 있었어요.</p>}
      <div className="card !p-4">
        <p className="text-center font-jua text-lg text-sky-ink">{title}</p>
        <p className="text-center text-sm text-slate-500">원래 시간 · {homeLabel}</p>
        <div className={`mt-3 grid gap-1.5 text-center ${weekend ? "grid-cols-7" : "grid-cols-5"}`}>
          {["월", "화", "수", "목", "금", "토", "일"].slice(0, cols).map((w) => <span key={w} className="text-xs font-bold text-slate-400">{w}</span>)}
          {weeks.flat().map((d) => {
            const x = byDay.get(d);
            const num = `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
            if (!x) return <span key={d} className="grid h-14 place-items-center text-sm text-slate-300">{num}</span>;
            const on = picked.includes(d);
            const mine = x.mine ? x.options.find((o) => o.slot === x.mine)?.label : null;
            return (
              <button key={d} type="button" aria-pressed={on} aria-label={`${x.label}${mine ? ` ${mine} 확정` : ""}`} onClick={() => toggle(d)} disabled={pending}
                className={`flex h-14 flex-col items-center justify-center rounded-2xl leading-tight transition ${on ? "bg-sky-deep text-white" : mine ? "bg-emerald-100 text-emerald-800" : "bg-sky-soft text-sky-ink"}`}>
                <b className="text-[15px]">{num}</b>
                {mine && <span className="text-[11px] font-bold">{short(mine)} 확정</span>}
              </button>
            );
          })}
        </div>
      </div>

      {sel.length === 0 ? (
        <p className="rounded-2xl bg-white px-4 py-4 text-center text-sm font-bold text-sky-ink">달력에서 날짜를 눌러 주세요 <span className="font-normal text-slate-500">(여러 날 가능)</span></p>
      ) : (
        <div className="card space-y-2 !p-4" aria-live="polite">
          <p className="text-center font-jua text-lg text-sky-ink">{dayRanges(sel.map((x) => x.day), (d) => byDay.get(d)!.label)}</p>
          <p className="text-center text-sm text-slate-500">{online ? "어느 시간 라이브를 들을까요? 누르면 바로 확정돼요." : "어느 시간에 올까요?"}</p>
          {sel[0].options.map((o) => {
            const open = sel.every((x) => x.options.find((y) => y.slot === o.slot)?.open);
            const already = sel.every((x) => x.mine === o.slot);
            return (
              <button key={o.slot} type="button" disabled={!open || already || pending || blocked} onClick={() => (online ? send(o.slot) : setAsk(o.slot))} className={`${box} ${open && !already && !blocked ? "bg-sky-deep text-white" : "bg-slate-100 text-slate-500"}`}>
                <span className="text-lg">{o.label}</span>
                <span className="text-sm">{already ? "이미 확정" : open ? o.time : sel.length > 1 ? "자리 없는 날이 있어요" : "자리 없음"}</span>
              </button>
            );
          })}
          {sel.some((x) => x.mine) && <button type="button" disabled={pending} onClick={() => send("home")} className={`${box} border border-sky-deep/30 bg-white text-sky-ink`}><span>원래 시간으로 되돌리기</span><span className="text-sm font-normal text-slate-500">{homeLabel}</span></button>}
        </div>
      )}
      <p className="text-center text-xs text-slate-500">{online ? "수업 당일까지 신청하고 바꿀 수 있어요." : "다음 주 수업까지, 수업 전날까지 신청하고 취소할 수 있어요."}</p>
      {ask && createPortal(
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(18,52,74,.5)] p-3 sm:items-center" role="alertdialog" aria-modal="true" aria-label="꼭 올 수 있는 날인가요?">
          <div className="w-full max-w-md space-y-3 rounded-[28px] bg-white p-6 text-center">
            <p className="font-jua text-2xl text-sky-ink">꼭 올 수 있는 날인가요?</p>
            <p className="font-jua text-xl text-sky-deep">{dayRanges(picked)} {sel[0]?.options.find((o) => o.slot === ask)?.label}</p>
            <p className="text-[15px] leading-relaxed text-slate-600">내가 잡은 자리만큼 다른 친구가 못 들어요.<br />못 오게 되면 <b className="text-sky-ink">전날까지 꼭 취소</b>해 주세요.</p>
            <p className="note-strong"><b>신청하고 {NO_SHOW_MAX}번 안 오면</b><br />이번 달 현장 교차수강을 신청할 수 없어요.{missed > 0 && <><br /><b>지금까지 {missed}번 안 왔어요.</b></>}</p>
            <button type="button" onClick={() => send(ask)} className="btn w-full">꼭 갈게요! 신청하기</button>
            <button type="button" onClick={() => setAsk(null)} className="text-sm text-slate-500 underline underline-offset-2">다시 고를게요</button>
          </div>
        </div>, document.body)}
    </div>
  );
}
