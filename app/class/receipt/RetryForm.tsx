"use client";

import { useState, useTransition } from "react";
import ReceiptStep from "@/app/guide/[kind]/ReceiptStep";
import type { ReceiptResult } from "@/app/receiptActions";
import { resubmitReceipt } from "@/app/actions";
import type { Kind } from "@/lib/config";

// 수강증 다시 올리기: 안내된 수강증(파란 카드)이 읽히면 [이 수강증으로 다시 제출] → 신청한 반과 같으면 바로 확인돼요.
export default function RetryForm({ appId, kind, menu, classText, channel }: { channel: string; appId: string; kind: Kind; menu: string; classText: string }) {
  const [result, setResult] = useState<ReceiptResult | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const ok = result?.status === "match" && !!result.id;
  return (
    <div className="space-y-4">
      <p className="rounded-2xl bg-sky-soft px-4 py-3 text-sm text-slate-700">신청한 반: <b className="text-sky-ink">{classText}</b></p>
      <ReceiptStep channel={channel} kind={kind} result={result} onResult={(r) => { setError(""); setResult(r); }} menu={menu} />
      {error && <p className="rounded-2xl bg-red-50 p-3 text-center text-sm font-bold text-red-600">{error}</p>}
      <button
        type="button"
        disabled={!ok || pending}
        onClick={() => start(async () => { const res = await resubmitReceipt(appId, result!.id!); if (res?.error) setError(res.error); })}
        className="btn w-full disabled:opacity-50"
      >
        {pending ? "제출하는 중…" : "이 수강증으로 다시 제출"}
      </button>
      {!ok && <p className="text-center text-xs text-slate-500">수강증이 읽히면 버튼이 켜져요.</p>}
    </div>
  );
}
