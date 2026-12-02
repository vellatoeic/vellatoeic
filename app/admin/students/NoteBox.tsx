"use client";

import { useState } from "react";
import { saveStudentAdminNote } from "@/app/actions";

// 학생 특이사항 (쌤만 보는 메모, 개인번호별이라 달이 바뀌어도 이어져요). 학생 명단 줄 · 학생 통합 화면 · 검색 결과에서 바로 쓰고 고쳐요.
// big = 학생 통합 화면용(넓게). 개인번호가 아직 없는 학생은 쓸 수 없어요(관리 첫 화면을 열면 번호가 채워져요).
export default function NoteBox({ no, initial, big = false }: { no: string | null; initial: string | null; big?: boolean }) {
  const [saved, setSaved] = useState(initial ?? "");
  const [text, setText] = useState(initial ?? "");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  if (!no) return big ? <p className="text-xs text-slate-400">개인번호가 아직 없어 특이사항을 쓸 수 없어요.</p> : null;
  if (!open) {
    return saved ? (
      <button type="button" onClick={() => setOpen(true)} title="눌러서 고치기" className={`block w-full rounded-xl bg-amber-50 text-left text-amber-900 ring-1 ring-amber-200 ${big ? "px-3 py-2 text-sm" : "px-2 py-1 text-xs"}`}>
        <b className="mr-1 rounded-full bg-amber-200 px-1.5 py-0.5 text-[11px] text-amber-900">특이사항</b>
        <span className="whitespace-pre-line">{saved}</span>
      </button>
    ) : (
      <button type="button" onClick={() => setOpen(true)} className={`inline-flex items-center gap-1 rounded-full border border-dashed border-amber-400 bg-amber-50/60 font-bold text-amber-700 hover:bg-amber-100 ${big ? "px-3 py-1.5 text-sm" : "px-2.5 py-0.5 text-xs"}`}>+ 특이사항 쓰기</button>
    );
  }
  return (
    <div className="space-y-1">
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={big ? 3 : 2} maxLength={500} autoFocus placeholder="예) 12/5 시험 예정 · 오전반으로 옮기고 싶어 함" className="input !py-1.5 text-sm" />
      {msg && <p className="text-xs font-bold text-red-600">{msg}</p>}
      <div className="flex gap-1.5">
        <button type="button" onClick={() => { setOpen(false); setText(saved); setMsg(""); }} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">취소</button>
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            const res = await saveStudentAdminNote(no, text);
            setBusy(false);
            if (res.error) return setMsg(res.error);
            setSaved(text.trim()); setOpen(false); setMsg("");
          }}
          className="rounded-full bg-sky-deep px-3 py-1 text-xs font-bold text-white disabled:opacity-60"
        >{busy ? "저장 중…" : "저장"}</button>
      </div>
    </div>
  );
}
