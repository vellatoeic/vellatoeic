"use client";

import { useEffect, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { logoutOtherDevices, touchDevice } from "@/app/deviceActions";
import { logout } from "@/app/actions";
import { DEVICE_CHECK } from "@/lib/devices";

// 학생 화면을 열 때 이 기기를 적어요 (하루 한 번 · 새로 로그인하면 바로). 3대째면 창이 뜨고, 고를 때까지 화면을 열 때마다 다시 떠요.
export default function DeviceTouch() {
  const [over, setOver] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, start] = useTransition();
  useEffect(() => {
    const today = new Date().toDateString();
    try { if (localStorage.getItem("vella-device") === today && !document.cookie.includes(`${DEVICE_CHECK}=`)) return; } catch { /* 저장이 안 돼도 적어요 */ }
    touchDevice(matchMedia("(display-mode: standalone)").matches).then((r) => {
      setOver(r.over);
      try { if (r.over) localStorage.removeItem("vella-device"); else localStorage.setItem("vella-device", today); } catch { /* 괜찮아요 */ }
    }).catch(() => {});
  }, []);
  if (!over) return null;
  const keep = () => start(async () => {
    const ok = await logoutOtherDevices().catch(() => false);
    if (!ok) return setFailed(true);
    try { localStorage.setItem("vella-device", new Date().toDateString()); } catch { /* 괜찮아요 */ }
    setOver(null);
  });
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-[rgba(18,52,74,.5)] p-3 sm:items-center" role="alertdialog" aria-modal="true" aria-label="한 계정은 2대까지예요">
      <div className="w-full max-w-md space-y-3 rounded-[28px] bg-white p-6 text-center">
        <p className="font-jua text-2xl text-sky-ink">한 계정은 2대까지예요</p>
        <p className="text-[15px] leading-relaxed text-slate-600">지금 {over}에서 로그인되어 있어요.<br />계속 보려면 다른 기기를 로그아웃해 주세요.</p>
        <button type="button" onClick={keep} disabled={busy} className="btn w-full">다른 기기 로그아웃하고 여기서 보기</button>
        <p className="text-xs text-slate-500">가장 오래 안 쓴 기기부터 로그아웃돼요.</p>
        {failed && <p role="alert" className="text-sm font-bold text-red-600">잠시 뒤 다시 눌러 주세요.</p>}
        <form action={logout}><button className="text-sm text-slate-500 underline underline-offset-2">이 기기에서 로그아웃하기</button></form>
      </div>
    </div>,
    document.body,
  );
}
