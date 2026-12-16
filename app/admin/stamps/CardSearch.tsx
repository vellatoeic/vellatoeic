"use client";
// 반 카드 안에서 이름 찾기 (2026-12-16 Vella: 한 반이 60~90명이 돼도 바로 찾게) — 치는 대로 그 카드의 이름 칩만 걸러요. 찾는 동안에는 접힌 칸도 펼쳐요
import { useRef } from "react";

export default function CardSearch({ count }: { count: number }) {
  const box = useRef<HTMLInputElement>(null);
  function run(q: string) {
    const card = box.current?.closest("article");
    if (!card) return;
    const key = q.replace(/\s/g, "");
    card.querySelectorAll<HTMLElement>("[data-name]").forEach((el) => { el.style.display = !key || (el.dataset.name ?? "").includes(key) ? "" : "none"; });
    if (key) card.querySelectorAll("details").forEach((x) => { x.open = true; });
  }
  if (count < 8) return null; // 적은 반은 찾기 칸 없이
  return <input ref={box} type="search" onChange={(e) => run(e.target.value)} placeholder="이 반에서 이름 찾기" autoComplete="off" className="input !w-full !py-1.5 !text-sm" aria-label="이 반에서 이름 찾기" />;
}
