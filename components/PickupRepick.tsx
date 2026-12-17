"use client";

import { useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { repickPickup } from "@/app/actions";

// 교재 수령 날짜 다시 고르기 (2026-12-17 Vella: 수령 시작일보다 이른 날을 이미 고른 학생에게만 예외로 — settings pickup_repick에 적힌 신청만).
// 로그인하면 뜨고, 날짜를 다시 고르면 사라져요. [나중에 할게요]는 이번만 닫아요(다음에 들어오면 다시 떠요).
export default function PickupRepick({ id, name, month, picked, minDay, minLabel, desk }: { id: string; name: string; month: number; picked: string; minDay: string; minLabel: string; desk: string }) {
  const router = useRouter();
  const [show, setShow] = useState(true);
  const [date, setDate] = useState(minDay);
  const [time, setTime] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  if (!show || typeof document === "undefined") return null;
  const save = () => start(async () => {
    const res = await repickPickup(id, date, time);
    if (res.error) return setError(res.error);
    setError(""); setDone(true); router.refresh();
  });
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(18,52,74,.5)] p-3 sm:items-center" role="alertdialog" aria-modal="true" aria-label="교재 수령 날짜 안내">
      <div className="w-full max-w-md space-y-3 rounded-[28px] bg-white p-6 text-center">
        {done ? (<>
          <p className="font-jua text-2xl text-sky-deep">수령 날짜를 바꿨어요</p>
          <p className="text-[15px] leading-relaxed text-slate-600">고른 날짜에 {desk}에서 교재를 받아 가세요. 이제 날짜는 바꿀 수 없어요.</p>
          <button type="button" onClick={() => setShow(false)} className="btn block w-full">확인했어요</button>
        </>) : (<>
          <p className="font-jua text-2xl text-red-600">교재 수령 날짜를 다시 골라 주세요</p>
          <p className="text-[15px] leading-relaxed text-slate-600">{name}님, {month}월 교재는 <b className="text-sky-ink">{minLabel}부터</b> 받을 수 있어요.<br />신청할 때 고른 <b>{picked}</b>에는 교재가 아직 준비되지 않아요.<br />번거롭게 해서 미안해요. 수령 날짜를 {minLabel} 이후로 조정 부탁드려요!</p>
          <div className="grid grid-cols-2 gap-2 text-left">
            <input type="date" value={date} min={minDay} onChange={(e) => setDate(e.target.value)} className="input" aria-label="수령 희망 날짜" />
            <input type="time" step={1800} value={time} onChange={(e) => setTime(e.target.value)} className="input" aria-label="수령 희망 시간" />
          </div>
          <p className="text-xs font-bold text-red-600">한 번 정하면 다시 바꿀 수 없어요. 신중하게 골라 주세요.</p>
          {error && <p className="text-sm font-bold text-red-500">{error}</p>}
          <button type="button" onClick={save} disabled={pending} className="btn block w-full">{pending ? "저장 중이에요" : "이 날짜로 받을게요"}</button>
          <button type="button" onClick={() => setShow(false)} className="text-sm text-slate-500 underline underline-offset-2">나중에 할게요</button>
        </>)}
      </div>
    </div>,
    document.body,
  );
}
