"use client";

import { useEffect, useState } from "react";
import Icon from "@/components/Icon";

// 단톡방 카드(들어갈 수 있는 상태): [들어가기]를 한 번 누르면 이 기기에서는 카드가 사라져요 (2026-12-01 Vella: 끝낸 일은 안 보이게).
// 다시 필요하면 그 자리의 작은 글씨 '단톡방 링크 다시 보기'로 펼쳐요. 기기에 달(기수)별로 기억해요.
const key = (cohort: string) => `vella-chat-joined:${cohort}`;

export default function ChatRoomOpen({ cohort, month, url, code }: { cohort: string; month: number; url: string; code?: string | null }) {
  const [joined, setJoined] = useState<boolean | null>(null);
  useEffect(() => {
    try { setJoined(localStorage.getItem(key(cohort)) === "1"); } catch { setJoined(false); }
  }, [cohort]);
  const mark = (v: boolean) => {
    try { if (v) localStorage.setItem(key(cohort), "1"); else localStorage.removeItem(key(cohort)); } catch { /* 저장이 안 돼도 링크는 열려요 */ }
    setJoined(v);
  };
  if (joined === null) return null;
  if (joined) {
    return <button type="button" onClick={() => mark(false)} className="block w-full text-right text-xs text-slate-400 underline underline-offset-2">{month}월 단톡방 링크 다시 보기</button>;
  }
  return (
    <a href={url} target="_blank" rel="noreferrer" onClick={() => mark(true)} className="flex items-center justify-between gap-3 rounded-2xl border-2 border-[#ffe58a] bg-[#fff9e0] px-4 py-3">
      <span>
        <span className="flex items-center gap-1.5 font-jua text-lg text-[#7d6728]"><Icon name="chat" size={24} />{month}월 벨라토익 단톡방</span>
        {code && <span className="text-sm text-[#a7741a]">참여코드 <b className="font-jua text-lg tracking-widest">{code}</b></span>}
      </span>
      <span className="shrink-0 text-sm font-bold text-[#a7741a]">들어가기 ↗</span>
    </a>
  );
}
