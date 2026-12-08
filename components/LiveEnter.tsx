"use client";

import type { ReactNode } from "react";

// 라이브 입장 버튼 (2026-12-08 Vella: 불라방 학생은 유튜브 채팅창에 이름을 남겨요).
// 누르는 순간 이름을 복사해 둬서, 유튜브 채팅창에 붙여넣기만 하면 돼요. 복사가 안 되는 기기여도 입장은 그대로 돼요.
export default function LiveEnter({ href, copy, className, children }: { href: string; copy?: string; className?: string; children: ReactNode }) {
  const onClick = () => {
    if (!copy) return;
    try { void navigator.clipboard?.writeText(copy).catch(() => {}); } catch { /* 복사가 안 돼도 입장해요 */ }
  };
  return <a href={href} target="_blank" rel="noreferrer" className={className} onClick={onClick}>{children}</a>;
}
