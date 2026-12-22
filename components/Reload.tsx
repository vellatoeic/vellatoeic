"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

// 새로고침 버튼: 홈 화면에 추가해 앱처럼 열면 브라우저의 새로고침 버튼이 없어서 화면 안에 둬요.
export default function Reload({ className = "", label = "새로고침" }: { className?: string; label?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return <button type="button" onClick={() => start(() => router.refresh())} className={className}>{pending ? "확인 중…" : label}</button>;
}
