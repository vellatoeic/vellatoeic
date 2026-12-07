"use client";

import { useState, useTransition } from "react";
import { saveSolveRequests } from "@/app/actions";

// 풀이 듣고 싶은 문제 (2026-12-04 Vella: 카페 댓글 대신): 숙제 문제 번호를 눌러 고르고 [보내기] → 쌤이 번호별 인원을 봐요. 다시 보내면 바뀌어요.
export default function SolveRequest({ appId, course, day, items, sent, below }: { appId: string; course: string; day: string; items: { key: string; nos: number[] }[]; sent: Record<string, number[]>; below?: React.ReactNode }) {
  const [picks, setPicks] = useState<Record<string, number[]>>(sent);
  const [saved, setSaved] = useState(Object.keys(sent).length > 0);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const total = Object.values(picks).reduce((n, v) => n + v.length, 0);
  const toggle = (key: string, no: number) => {
    setPicks((p) => { const cur = p[key] ?? []; const next = cur.includes(no) ? cur.filter((x) => x !== no) : [...cur, no].sort((a, b) => a - b); return { ...p, [key]: next }; });
    setDirty(true);
  };
  const send = () => start(async () => {
    setError("");
    const res = await saveSolveRequests(appId, course, day, picks);
    if (res?.error) return setError(res.error);
    setSaved(total > 0); setDirty(false);
  });
  return (
    <div className="mt-2 rounded-xl bg-white/80 px-2 py-3 ring-1 ring-[#bfe3f7] sm:px-3">
      <p className="font-jua text-sm text-[#1f5a80]">풀이 듣고 싶은 문제</p>
      {/* 안내 멘트 (2026-12-07 Vella: 시작반도 답안 채점 후 풀이 듣고 싶은 문제를 골라 두게) */}
      <p className="mt-1 rounded-lg bg-[#fff7d6] px-2.5 py-1.5 text-[13px] font-bold leading-snug text-[#8a6100]">숙제 문제를 풀고 아래 [답안 확인]으로 채점한 뒤, 풀이 듣고 싶은 문제 번호를 골라 보내 주세요. 수업에서 함께 풀어요!</p>
      {items.map((it) => (
        <div key={it.key} className="mt-2">
          <p className="text-xs font-bold text-[#5b88a6]">{it.key}</p>
          <div className="mt-1 flex flex-wrap gap-1 sm:gap-1.5">
            {it.nos.map((no) => {
              const on = (picks[it.key] ?? []).includes(no);
              return <button key={no} type="button" aria-pressed={on} onClick={() => toggle(it.key, no)} className={`h-9 min-w-9 rounded-full px-2 font-jua text-sm ${on ? "bg-[#2b8fc7] text-white shadow-[0_2px_0_#1f6f9e]" : "bg-[#eaf6fd] text-[#1f5a80]"}`}>{no}</button>;
            })}
          </div>
        </div>
      ))}
      {/* 답안 확인 버튼: 번호 동그라미 바로 아래 (채점 → 번호 고르기) */}
      {below && <div className="mt-3">{below}</div>}
      <button type="button" onClick={send} disabled={pending || (!dirty && saved) || (!dirty && total === 0)} className="mt-3 block w-full rounded-2xl bg-[#2b8fc7] px-3 py-2.5 text-center font-jua text-[15px] text-white shadow-[0_3px_0_#1f6f9e] disabled:bg-[#cfe6f5] disabled:text-[#5b88a6] disabled:shadow-none">
        {pending ? "보내는 중…" : saved && !dirty ? `쌤에게 보냈어요 · ${total}문제` : total > 0 ? `${total}문제 풀이 요청 보내기` : saved ? "요청 모두 빼기" : "번호를 골라 주세요"}
      </button>
      {saved && !dirty && <p className="mt-1 text-center text-xs text-[#7aa3bd]">번호를 다시 누르면 바꿀 수 있어요</p>}
      {error && <p className="mt-1 text-center text-xs font-bold text-red-600">{error}</p>}
    </div>
  );
}
