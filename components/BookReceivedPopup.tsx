"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { confirmBookReceived } from "@/app/actions";

// 불라방 데스크 수령 학생: 수령 희망일이 됐는데 [교재 받았어요]를 아직 안 눌렀으면 하루에 한 번 팝업으로 물어봐요 (2026-12-02 Vella).
// [교재 받았어요] → 수령 완료 처리 · [아직 못 받았어요] → 오늘은 다시 안 물어요(내일 다시). 기기에 날짜별로 기억해요.
export default function BookReceivedPopup({ id, desk, when, today }: { id: string; desk: string; when?: string; today: string }) {
  const key = `vella-book-popup:${id}:${today}`;
  const [show, setShow] = useState(false);
  useEffect(() => {
    try { if (localStorage.getItem(key) !== "1") setShow(true); } catch { setShow(true); }
  }, [key]);
  const later = () => { try { localStorage.setItem(key, "1"); } catch { /* 저장이 안 돼도 닫혀요 */ } setShow(false); };
  if (!show) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(18,52,74,.5)] p-3 sm:items-center" role="dialog" aria-modal="true" aria-label="교재 수령 확인">
      <div className="w-full max-w-md space-y-3 rounded-[28px] bg-white p-6 text-center">
        <p className="font-jua text-2xl text-sky-ink">교재 받으셨나요?</p>
        <p className="text-[15px] leading-relaxed text-slate-600">{desk}에서 교재를 받았다면<br /><b className="text-sky-ink">[교재 받았어요]</b>를 꼭 눌러 주세요.{when && <span className="mt-1 block text-sm text-slate-400">수령 희망: {when}</span>}</p>
        <form action={confirmBookReceived}>
          <input type="hidden" name="id" value={id} />
          <button className="btn w-full">교재 받았어요 ✓</button>
        </form>
        <button type="button" onClick={later} className="text-sm text-slate-500 underline underline-offset-2">아직 못 받았어요</button>
      </div>
    </div>,
    document.body,
  );
}
