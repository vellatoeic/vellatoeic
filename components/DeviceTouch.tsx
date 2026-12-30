"use client";

import { useEffect } from "react";
import { touchDevice } from "@/app/deviceActions";

// 학생 화면을 열 때 하루 한 번, 이 기기를 계정의 기기로 적어요 (한 계정 2대 확인용)
export default function DeviceTouch() {
  useEffect(() => {
    const today = new Date().toDateString();
    try { if (localStorage.getItem("vella-device") === today) return; localStorage.setItem("vella-device", today); } catch { /* 저장이 안 돼도 적어요 */ }
    touchDevice(matchMedia("(display-mode: standalone)").matches).catch(() => {});
  }, []);
  return null;
}
