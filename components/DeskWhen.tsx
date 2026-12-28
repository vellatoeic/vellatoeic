"use client";

import { useState } from "react";
import { DESK_HOURS_TEXT, deskDayText, deskOpenDays, deskSlots } from "@/lib/deskHours";

// 데스크 수령 날짜·시간 고르기: 문 여는 날과 그날 운영시간만 목록에 나와요 (lib/deskHours.ts)
type Props = { minDay: string; onDate?: (v: string) => void; onTime?: (v: string) => void };
export default function DeskWhen({ minDay, onDate, onTime }: Props) {
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const pickTime = (v: string) => { setTime(v); onTime?.(v); };
  const pickDate = (v: string) => {
    setDate(v); onDate?.(v);
    if (time && !deskSlots(v).includes(time)) pickTime(""); // 토요일처럼 그 시간에 문을 안 열면 시간을 다시 골라요
  };
  return (
    <div className="space-y-1 text-left">
      <div className="grid grid-cols-2 gap-2">
        <select name="pickup_date" required className="input" aria-label="수령 희망 날짜" value={date} onChange={(e) => pickDate(e.target.value)}>
          <option value="" disabled>날짜 고르기</option>
          {deskOpenDays(minDay).map((d) => <option key={d} value={d}>{deskDayText(d)}</option>)}
        </select>
        <select name="pickup_time" required disabled={!date} className="input" aria-label="수령 희망 시간" value={time} onChange={(e) => pickTime(e.target.value)}>
          <option value="" disabled>{date ? "시간 고르기" : "날짜 먼저"}</option>
          {deskSlots(date).map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>
      <span className="block text-xs text-slate-500">학원 운영시간 {DESK_HOURS_TEXT}</span>
    </div>
  );
}
