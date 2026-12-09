"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

// 실제 공간 사진 줄 (2026-12-09 Vella: 스터디 공간에 실제 장소 사진 2장) — 작은 사진을 누르면 크게 보여요
export default function Photos({ items }: { items: { src: string; alt: string; w: number; h: number }[] }) {
  const [open, setOpen] = useState<number | null>(null);
  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <div className="tour-photos">
      {items.map((p, n) => (
        <button key={p.src} type="button" onClick={() => setOpen(n)} aria-label={`${p.alt} 크게 보기`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.src} alt={p.alt} width={p.w} height={p.h} loading="lazy" decoding="async" draggable={false} />
        </button>
      ))}
      {open !== null && createPortal(
        <div className="tour-photo-dim" role="dialog" aria-modal="true" aria-label={items[open].alt} onClick={() => setOpen(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={items[open].src} alt={items[open].alt} />
          <button type="button" className="tour-photo-close">닫기</button>
        </div>, document.body)}
    </div>
  );
}
