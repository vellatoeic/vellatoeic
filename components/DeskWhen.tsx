"use client";

import { DESK_HOURS_TEXT, DESK_SLOTS, deskDayText, deskOpenDays } from "@/lib/deskHours";

// 데스크 수령 날짜·시간 고르기: 문 여는 날과 시간만 목록에 나와요 (lib/deskHours.ts)
type Props = { minDay: string; date?: string; time?: string; onDate?: (v: string) => void; onTime?: (v: string) => void };
export default function DeskWhen({ minDay, date, time, onDate, onTime }: Props) {
  return (
    <div className="space-y-1 text-left">
      <div className="grid grid-cols-2 gap-2">
        <select name="pickup_date" required className="input" aria-label="수령 희망 날짜" {...(onDate ? { value: date, onChange: (e) => onDate(e.target.value) } : { defaultValue: "" })}>
          <option value="" disabled>날짜 고르기</option>
          {deskOpenDays(minDay).map((d) => <option key={d} value={d}>{deskDayText(d)}</option>)}
        </select>
        <select name="pickup_time" required className="input" aria-label="수령 희망 시간" {...(onTime ? { value: time, onChange: (e) => onTime(e.target.value) } : { defaultValue: "" })}>
          <option value="" disabled>시간 고르기</option>
          {DESK_SLOTS.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>
      <span className="block text-xs text-slate-500">학원 운영시간 {DESK_HOURS_TEXT}</span>
    </div>
  );
}
