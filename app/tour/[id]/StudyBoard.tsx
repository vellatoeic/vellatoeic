"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

// 스터디 방 그림 속 화이트보드에 스터디 인증 사진을 엽서처럼 붙여요 (2026-12-08 Vella). 엽서를 누르면 크게 보여요.
// 자리 = 그림 안 %(엽서 가운데) + 기울기. 화이트보드 안쪽은 가로 31~73% · 세로 6~44%.
const ONE = [{ x: 52, y: 25, r: -4 }];
const SLOTS = [{ x: 39, y: 16, r: -6 }, { x: 52, y: 15, r: 4 }, { x: 65, y: 17, r: -3 }, { x: 40, y: 33, r: 5 }, { x: 53, y: 34, r: -4 }, { x: 65, y: 33, r: 6 }];
export const BOARD_MAX = SLOTS.length;

export default function StudyBoard({ photos, children }: { photos: string[]; children: React.ReactNode }) {
  const [open, setOpen] = useState<number | null>(null);
  const list = photos.slice(0, BOARD_MAX), slots = list.length === 1 ? ONE : SLOTS;
  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <div className={`tour-pin${list.length === 1 ? " one" : ""}`}>
      {children}
      {list.map((url, n) => (
        <button key={url} type="button" className="tour-postcard" style={{ left: `${slots[n].x}%`, top: `${slots[n].y}%`, "--r": `${slots[n].r}deg` } as React.CSSProperties} onClick={() => setOpen(n)} aria-label={`수강생 스터디 인증 사진 ${n + 1} 크게 보기`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt="" loading="lazy" decoding="async" draggable={false} />
        </button>
      ))}
      {open !== null && createPortal(
        <div className="tour-photo-dim" role="dialog" aria-modal="true" aria-label="스터디 인증 사진" onClick={() => setOpen(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={list[open]} alt={`수강생 스터디 인증 사진 ${open + 1}`} />
          <button type="button" className="tour-photo-close">닫기</button>
        </div>, document.body)}
    </div>
  );
}
