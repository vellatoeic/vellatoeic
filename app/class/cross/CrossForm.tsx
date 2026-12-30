"use client";

import { startTransition, useActionState, useState } from "react";
import { createPortal } from "react-dom";
import { NO_SHOW_MAX, dayRanges } from "@/lib/dayRanges";
import { applyCross, type CrossState } from "@/app/crossActions";

export type CrossDay = { day: string; label: string; mine: string | null; options: { slot: string; label: string; time: string; open: boolean }[] };

const short = (label: string) => label.replace("반", ""); // 날짜 칩: 저녁반 → 저녁

// 날짜 칩을 누르고 → 큰 시간 카드에서 바로 신청 (2026-12-31 Vella: 직관적이고 깔끔하게). 한 줄 4칸 = 한 주(월~목).
// 기본은 하루씩, [여러 날 고르기]를 켜면 여러 날을 한꺼번에. 남은 자리 수는 학생에게 보여주지 않아요(자리 없음만).
export default function CrossForm({ appId, days, title, home, online = false, missed = 0 }: { online?: boolean; missed?: number; appId: string; days: CrossDay[]; title: string; home: { slot: string; label: string; time: string } }) {
  const [state, action, pending] = useActionState<CrossState, FormData>(applyCross, {});
  const [ask, setAsk] = useState<string | null>(null); // 현장: 신청 전에 한 번 더 다짐받는 창
  const blocked = missed >= NO_SHOW_MAX;
  const [many, setMany] = useState(false);
  const [picked, setPicked] = useState<string[]>([days[0].day]);

  const byDay = new Map(days.map((d) => [d.day, d]));
  const live = picked.filter((d) => byDay.has(d));
  const sel = (live.length ? live : [days[0].day]).map((d) => byDay.get(d)!);
  const tap = (d: string) => setPicked((l) => (!many ? [d] : !l.includes(d) ? [...l, d].sort() : l.length > 1 ? l.filter((x) => x !== d) : l));
  const send = (slot: string) => {
    setAsk(null);
    const fd = new FormData();
    fd.set("app", appId); fd.set("slot", slot);
    for (const x of sel) fd.append("day", x.day);
    startTransition(() => action(fd));
  };
  const range = dayRanges(sel.map((x) => x.day), (d) => byDay.get(d)!.label);
  const order = ["am", "af", "pm"];
  const cards = [{ ...home, home: true }, ...days[0].options.map((o) => ({ slot: o.slot, label: o.label, time: o.time, home: false }))].sort((a, b) => order.indexOf(a.slot) - order.indexOf(b.slot));

  return (
    <div className="space-y-4">
      <div className="card space-y-4 !p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-jua text-2xl text-sky-ink">교차수강 신청</h1>
          <span className="rounded-full bg-sky-soft px-3 py-1.5 text-[13px] font-bold text-sky-ink">{title}</span>
        </div>
        <div className="grid grid-cols-4 gap-2 text-center">
          {days.map((x) => {
            const on = sel.includes(x);
            const mine = x.mine ? x.options.find((o) => o.slot === x.mine)?.label : null;
            const [num, week] = [`${Number(x.day.slice(5, 7))}/${Number(x.day.slice(8, 10))}`, x.label.match(/\((.)\)/)?.[1] ?? ""];
            return (
              <button key={x.day} type="button" aria-pressed={on} aria-label={`${x.label}${mine ? ` ${mine} 신청 완료` : ""}`} onClick={() => tap(x.day)} disabled={pending}
                className={`flex min-h-[68px] flex-col items-center justify-center rounded-2xl border-2 leading-tight ${on ? "border-sky-deep bg-sky-deep text-white" : mine ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-slate-200 bg-white text-sky-ink"}`}>
                <b className="text-[17px]">{num}</b>
                <span className={`text-[13px] ${on ? "" : mine ? "font-bold" : "text-slate-500"}`}>{mine ? short(mine) : week}</span>
              </button>
            );
          })}
        </div>
        {days.length > 1 && <button type="button" aria-pressed={many} onClick={() => { setMany(!many); setPicked([sel[0].day]); }} className="block w-full text-center text-sm text-sky-deep underline underline-offset-4">{many ? "하루씩 고르기" : "여러 날 한꺼번에 고르기"}</button>}
      </div>

      {state.ok && <p role="status" className="rounded-2xl bg-emerald-50 px-4 py-3 text-center font-bold text-emerald-700">{state.ok}</p>}
      {state.error && <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-center font-bold text-red-600">{state.error}</p>}
      {blocked && <p role="alert" className="note-strong text-center"><b>이번 달 현장 교차수강은 신청할 수 없어요.</b><br />신청하고 오지 않은 날이 {missed}번 있었어요.</p>}

      <p className="px-1 font-jua text-lg text-sky-ink" aria-live="polite">{range}</p>
      <div className={`!mt-2 grid gap-2.5 ${cards.length === 2 ? "grid-cols-2" : "grid-cols-3"}`}>
        {cards.map((c) => {
          const done = sel.every((x) => (c.home ? !x.mine : x.mine === c.slot));
          const open = c.home || sel.every((x) => x.options.find((o) => o.slot === c.slot)?.open);
          const can = !done && open && !pending && (c.home || !blocked);
          const moved = done && !c.home;
          const word = done ? (c.home ? "내 시간" : "신청 완료") : c.home ? "되돌리기" : blocked ? "신청 불가" : !open ? "자리 없음" : "신청하기";
          return (
            <div key={c.slot} className={`flex flex-col items-center rounded-[20px] border-2 px-2 pb-2.5 pt-4 text-center ${moved ? "border-emerald-500 bg-emerald-50" : done ? "border-sky-main bg-sky-soft" : "border-slate-200 bg-white"}`}>
              <b className="font-jua text-[22px] leading-tight text-sky-ink">{c.time.split("~")[0].trim()}</b>
              <span className="mb-3 mt-0.5 text-sm text-slate-500">{c.label}</span>
              <button type="button" disabled={!can} onClick={() => (c.home ? send("home") : online ? send(c.slot) : setAsk(c.slot))} aria-label={`${c.label} ${word}`}
                className={`min-h-[44px] w-full rounded-xl text-[15px] font-bold ${can ? (c.home ? "border border-sky-deep/40 bg-white text-sky-deep" : "bg-sky-deep text-white") : moved ? "bg-emerald-100 text-emerald-800" : done ? "bg-white/70 text-sky-ink" : "bg-slate-100 text-slate-400"}`}>{word}</button>
            </div>
          );
        })}
      </div>
      <p className="text-center text-[13px] text-slate-500">{online ? "당일까지 신청 · 신청한 날 그 시간 라이브가 열려요" : "수업 전날까지 신청 · 그 시간 불라방도 함께 열려요"}</p>
      {ask && createPortal(
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(18,52,74,.5)] p-3 sm:items-center" role="alertdialog" aria-modal="true" aria-label="꼭 올 수 있는 날인가요?">
          <div className="w-full max-w-md space-y-3 rounded-[28px] bg-white p-6 text-center">
            <p className="font-jua text-2xl text-sky-ink">꼭 올 수 있는 날인가요?</p>
            <p className="font-jua text-xl text-sky-deep">{dayRanges(sel.map((x) => x.day))} {sel[0]?.options.find((o) => o.slot === ask)?.label}</p>
            <p className="text-[15px] leading-relaxed text-slate-600">내가 잡은 자리만큼 다른 친구가 못 들어요.<br />못 오게 되면 <b className="text-sky-ink">전날까지 꼭 취소</b>해 주세요.</p>
            <p className="note-strong"><b>신청하고 {NO_SHOW_MAX}번 안 오면</b><br />이번 달 현장 교차수강을 신청할 수 없어요.{missed > 0 && <><br /><b>지금까지 {missed}번 안 왔어요.</b></>}</p>
            <button type="button" onClick={() => send(ask)} className="btn w-full">꼭 갈게요! 신청하기</button>
            <button type="button" onClick={() => setAsk(null)} className="text-sm text-slate-500 underline underline-offset-2">다시 고를게요</button>
          </div>
        </div>, document.body)}
    </div>
  );
}
