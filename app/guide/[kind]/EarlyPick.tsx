"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import DeskWhen from "@/components/DeskWhen";
import { pickEarlyPickup } from "@/app/actions";

// 이미 교재를 신청한 현장 학생: 문자 링크에서 데스크 수령 날짜만 한 번 골라요 (2026-12-28 Vella)
export default function EarlyPick({ id, title, name, minDay, desk, pending: unpaid }: { id: string; title: string; name: string; minDay: string; desk: string; pending: boolean }) {
  const router = useRouter();
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const save = () => start(async () => {
    const r = await pickEarlyPickup(id, date, time);
    if (r.error) return setError(r.error);
    router.push(`/my/${id}`);
  });
  return (
    <section className="card space-y-4">
      <div className="text-center">
        <p className="font-jua text-2xl text-sky-ink">{name}님, 언제 받을까요?</p>
        <p className="mt-1 text-sm text-slate-600">{title} · 이미 신청했으니 날짜만 고르면 돼요.</p>
      </div>
      <DeskWhen minDay={minDay} date={date} time={time} onDate={setDate} onTime={setTime} />
      <p className="text-xs text-slate-500">{desk}에서 받고, 첫 수업 날 강의실에서는 따로 드리지 않아요.</p>
      <p className="rounded-xl bg-red-50 p-2.5 text-sm font-bold text-red-600">한 번 정하면 바꿀 수 없어요. 신중하게 골라 주세요.</p>
      {unpaid && <p className="rounded-xl bg-amber-50 p-2.5 text-sm font-bold text-amber-800">아직 교재비 입금 확인 전이에요. 입금이 확인된 뒤에 받을 수 있어요.</p>}
      {error && <p className="text-center text-sm font-bold text-red-500">{error}</p>}
      <button type="button" onClick={save} disabled={busy} className="btn w-full">{busy ? "저장 중이에요" : "이 날짜로 받을게요"}</button>
    </section>
  );
}
