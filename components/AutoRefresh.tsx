"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// 입금 확인을 기다리는 화면: 10초마다 새로 확인해요 (화면을 보고 있을 때만 · 35분 뒤 멈춤)
export default function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    const end = Date.now() + 35 * 60 * 1000;
    const t = setInterval(() => {
      if (Date.now() > end) return clearInterval(t);
      if (document.visibilityState === "visible") router.refresh();
    }, 10000);
    return () => clearInterval(t);
  }, [router]);
  return null;
}
