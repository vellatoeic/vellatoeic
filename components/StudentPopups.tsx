"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "@/components/Icon";
import type { StudentPopup } from "@/lib/studentNudges";

// 학생 팝업 (2026-12-08 Vella): 중간 등록생 환영 · 1주일 넘게 결석 · 숙제 3번 연속 미제출.
// 한 번에 하나씩만 보여주고, 닫으면 기기에 기억해요 (결석·숙제는 하루 한 번, 환영은 한 번). 문구·조건은 lib/studentNudges.ts.
export default function StudentPopups({ items }: { items: StudentPopup[] }) {
  const [open, setOpen] = useState<StudentPopup[] | null>(null);
  const keys = items.map((x) => x.key).join("|");
  useEffect(() => {
    setOpen(items.filter((x) => { try { return localStorage.getItem(x.key) !== "1"; } catch { return true; } }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keys]);
  const now = open?.[0];
  if (!now) return null;
  const close = () => {
    try { localStorage.setItem(now.key, "1"); } catch { /* 저장이 안 돼도 닫혀요 */ }
    setOpen((list) => (list ?? []).slice(1));
  };
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(18,52,74,.5)] p-3 sm:items-center" role="alertdialog" aria-modal="true" aria-label={now.title}>
      <div className="max-h-[88dvh] w-full max-w-md space-y-3 overflow-y-auto rounded-[28px] bg-white p-6 text-center">
        <p className={`font-jua text-2xl ${now.kind === "welcome" ? "text-sky-ink" : "text-red-600"}`}>
          {now.title}{now.kind === "absent" && <Icon name="star" size={26} className="ml-1" />}
        </p>
        <p className="whitespace-pre-line text-[15px] leading-relaxed text-slate-600">{now.body}</p>
        {now.steps && (
          <ol className="space-y-2 text-left">
            {now.steps.map((s, i) => (
              <li key={s.title} className={`rounded-2xl px-3.5 py-2.5 ${s.must ? "bg-[#fff1f1] ring-2 ring-red-200" : "bg-[#f3f9fd]"}`}>
                <b className="font-jua text-[17px] text-sky-ink">{i + 1}. {s.title}{s.must && <span className="ml-1.5 rounded-full bg-red-500 px-2 py-0.5 align-middle text-xs text-white">필수</span>}</b>
                <span className="mt-0.5 block text-sm leading-relaxed text-slate-600">{s.text}</span>
              </li>
            ))}
          </ol>
        )}
        {now.chat && (
          <a href={now.chat.url} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-3 rounded-2xl border-2 border-[#ffe58a] bg-[#fff9e0] px-4 py-3 text-left">
            <span>
              <span className="block font-jua text-lg text-[#7d6728]">{now.chat.month}월 벨라토익 단톡방</span>
              {now.chat.code && <span className="text-sm text-[#a7741a]">참여코드 <b className="font-jua text-lg tracking-widest">{now.chat.code}</b></span>}
            </span>
            <span className="shrink-0 text-sm font-bold text-[#a7741a]">들어가기 ↗</span>
          </a>
        )}
        <a href={now.href} onClick={close} className="btn block w-full">{now.cta}</a>
        <button type="button" onClick={close} className="text-sm text-slate-500 underline underline-offset-2">{now.close}</button>
      </div>
    </div>,
    document.body,
  );
}
