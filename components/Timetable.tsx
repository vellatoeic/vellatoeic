"use client";

import Icon from "./Icon";
import { useState } from "react";
import { TIME_SLOTS, cohortSlots, klassTimes, slotIcon, type Klass, type TimeSlot } from "@/lib/config";

const ROWS: { klass: Klass; name: string }[] = [
  { klass: "start-daily", name: "시작반" },
  { klass: "solve-daily", name: "문풀반" },
  { klass: "intensive-daily", name: "속성반" },
];

// 공개 화면용 수업 시간표. 시간대 탭으로 바꿔 봐요. cohort = 보여줄 달(방학 달은 오전·오후·저녁 3타임, 없으면 평달)
export default function Timetable({ initial = "am", cohort }: { initial?: TimeSlot; cohort?: string | null }) {
  const slots = cohortSlots(cohort);
  const [picked, setSlot] = useState<TimeSlot>(initial);
  const slot = slots.includes(picked) ? picked : slots[0];
  return (
    <section className="card space-y-3">
      <p className="flex items-center gap-2 font-jua text-2xl text-sky-ink"><Icon name="calendar" size={30} />{cohort ? `${Number(cohort.slice(5, 7))}월 ` : ""}수업 시간표</p>
      <div className={`grid gap-1 rounded-2xl bg-sky-soft p-1 ${slots.length > 2 ? "grid-cols-3" : "grid-cols-2"}`}>
        {slots.map((s) => (
          <button key={s} type="button" onClick={() => setSlot(s)} className={`rounded-xl py-2.5 font-jua text-lg ${slot === s ? "bg-sky-deep text-white" : "text-sky-ink"}`}>
            <span className="inline-flex items-center justify-center gap-1.5"><Icon name={slotIcon(s)} size={20} />{TIME_SLOTS[s]}</span>
          </button>
        ))}
      </div>
      <ul className="space-y-2">
        {ROWS.map((r) => {
          const t = klassTimes(cohort, r.klass)[slot];
          if (!t) return (
            <li key={r.klass} className="rounded-2xl bg-slate-50 px-4 py-3">
              <p className="font-jua text-lg text-slate-400">{r.name} <span className="text-sm font-normal">{TIME_SLOTS[slot]} 수업이 없어요</span></p>
            </li>
          );
          return (
            <li key={r.klass} className="rounded-2xl bg-sky-soft px-4 py-3">
              <p className="font-jua text-lg text-sky-ink">{r.name} <span className="text-sky-deep">{t.from}~{t.to}</span></p>
              <p className="text-sm text-slate-600">{t.detail}</p>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-slate-500">주 4일(종합반)은 월~목, 격일반은 월·수 또는 화·목이에요.</p>
    </section>
  );
}
