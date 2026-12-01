"use client";

import { useEffect, useState } from "react";
import Icon from "@/components/Icon";
import { AUDIO_EVENT, readGot } from "./store";

// LC 음원 칸: 다 받으면 한 줄로 접어 둬요 (2026-12-01 Vella: 끝낸 일은 안 보이게). [다시 보기]로 펼쳐서 다시 받을 수 있어요.
// 새 음원이 올라와 안 받은 파일이 생기면 다시 펼쳐져요.
export default function AudioBox({ cohort, ids, children }: { cohort: string; ids: string[]; children: React.ReactNode }) {
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const sync = () => { const got = new Set(readGot(cohort)); setAll(ids.length > 0 && ids.every((x) => got.has(x))); };
    sync();
    window.addEventListener(AUDIO_EVENT, sync);
    return () => window.removeEventListener(AUDIO_EVENT, sync);
  }, [cohort, ids]);
  if (all && !open) {
    return (
      <div id="lc-audio" className="mt-4 flex scroll-mt-4 items-center justify-between gap-2 rounded-2xl bg-emerald-50 px-4 py-2.5 text-sm">
        <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700"><Icon name="check" size={18} />LC 음원 {ids.length}개 다 받았어요</span>
        <button type="button" onClick={() => setOpen(true)} className="text-xs text-slate-500 underline underline-offset-2">다시 보기</button>
      </div>
    );
  }
  return <div id="lc-audio" className="mt-4 scroll-mt-4 rounded-2xl bg-sky-soft p-4">{children}</div>;
}
