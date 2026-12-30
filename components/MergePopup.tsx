"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import SocialButtons from "./SocialButtons";
import { PROVIDER_LABEL, type Provider } from "@/lib/socialLogin";

// 계정 합치기 안내 (하루 한 번)
export default function MergePopup({ providers }: { providers: Provider[] }) {
  const [show, setShow] = useState(false);
  const key = "vella-merge-invite";
  useEffect(() => { try { setShow(localStorage.getItem(key) !== new Date().toDateString()); } catch { setShow(true); } }, []);
  if (!show) return null;
  const close = () => { try { localStorage.setItem(key, new Date().toDateString()); } catch { /* 괜찮아요 */ } setShow(false); };
  const names = providers.map((p) => PROVIDER_LABEL[p]).join(" · ");
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(18,52,74,.5)] p-3 sm:items-center" role="alertdialog" aria-modal="true" aria-label="계정을 하나로 합쳐 주세요">
      <div className="w-full max-w-md space-y-3 rounded-[28px] bg-white p-6 text-center">
        <p className="font-jua text-2xl text-sky-ink">계정을 하나로 합쳐 주세요</p>
        <p className="text-[15px] leading-relaxed text-slate-600">{names} 계정으로 신청한 기록도 있어요.<br />한 번만 로그인하면 자동으로 합쳐져요.</p>
        <SocialButtons providers={providers} next="/class" merge />
        <button type="button" onClick={close} className="text-sm text-slate-500 underline underline-offset-2">나중에 할게요</button>
      </div>
    </div>,
    document.body,
  );
}
