"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { clearOnsitePickup, setPickupWhen } from "@/app/actions";

// 첫 수업 날 못 오는 현장 학생: 데스크 미리 수령 날짜를 쌤이 넣고 · 바꾸고 · 첫날 지급으로 되돌려요 (2026-12-28 Vella)
export default function EarlyPickup({ id, date: d0, time: t0, desk }: { id: string; date: string | null; time: string | null; desk: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(d0 ?? "");
  const [time, setTime] = useState(t0 ?? "");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const run = (job: () => Promise<{ ok?: true; error?: string }>) => start(async () => {
    const r = await job();
    if (r.error) return setError(r.error);
    setError(""); setOpen(false); router.refresh();
  });
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-slate-600">{d0 ? <>{desk}에서 미리 받기 · <b className="text-sky-ink">{Number(d0.slice(5, 7))}/{Number(d0.slice(8, 10))} {t0}</b></> : "교재: 첫 수업 날 강의실에서 받기"}</span>
      {!open && <button type="button" onClick={() => { setDate(d0 ?? ""); setTime(t0 ?? ""); setOpen(true); }} className="text-sky-deep underline underline-offset-2">{d0 ? "바꾸기" : "데스크 미리 수령으로 바꾸기"}</button>}
      {open && (
        <span className="flex flex-wrap items-center gap-1.5">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input !w-auto !py-1.5 !text-sm" aria-label="수령 날짜" />
          <input type="time" step={1800} value={time} onChange={(e) => setTime(e.target.value)} className="input !w-auto !py-1.5 !text-sm" aria-label="수령 시간" />
          <button type="button" disabled={pending} onClick={() => run(() => setPickupWhen(id, date, time))} className="btn !px-3 !py-1.5 !text-sm">{pending ? "저장 중" : "저장"}</button>
          {d0 && <button type="button" disabled={pending} onClick={() => run(() => clearOnsitePickup(id))} className="btn-ghost !px-3 !py-1.5 text-sm">첫날 강의실 수령으로</button>}
          <button type="button" onClick={() => { setOpen(false); setError(""); }} className="text-xs text-slate-500 underline">취소</button>
        </span>
      )}
      {error && <span className="basis-full text-xs font-bold text-red-500">{error}</span>}
    </div>
  );
}
