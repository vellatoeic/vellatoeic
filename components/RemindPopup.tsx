"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";

// 꼭 해야 할 일을 하루에 한 번 팝업으로 알려요 (2026-12-02 Vella: 수강증 다시 올리기 등).
// [버튼] → 그 화면으로 · [나중에 할게요] → 오늘은 다시 안 떠요(내일 다시). 기기에 날짜별로 기억해요.
export default function RemindPopup({ storageKey, title, body, href, cta, calm = false }: { calm?: boolean; storageKey: string; title: string; body: string; href: string; cta: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    try { if (localStorage.getItem(storageKey) !== "1") setShow(true); } catch { setShow(true); }
  }, [storageKey]);
  const later = () => { try { localStorage.setItem(storageKey, "1"); } catch { /* 저장이 안 돼도 닫혀요 */ } setShow(false); };
  if (!show) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(18,52,74,.5)] p-3 sm:items-center" role="alertdialog" aria-modal="true" aria-label={title}>
      <div className="w-full max-w-md space-y-3 rounded-[28px] bg-white p-6 text-center">
        <p className={`font-jua text-2xl ${calm ? "text-sky-ink" : "text-red-600"}`}>{title}</p>
        <p className="whitespace-pre-line text-[15px] leading-relaxed text-slate-600">{body}</p>
        <Link href={href} onClick={later} className="btn block w-full">{cta}</Link>
        <button type="button" onClick={later} className="text-sm text-slate-500 underline underline-offset-2">나중에 할게요</button>
      </div>
    </div>,
    document.body,
  );
}
