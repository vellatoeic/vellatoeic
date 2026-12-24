import Link from "next/link";

// 강의실 맨 위 선택 (2026-12-24 Vella: 이번 달 수업과 지난달 다시보기 화면을 구분 · 학생이 골라서 봐요)
// 지난달 다시보기를 쓸 수 있거나(수강권) 구매 안내 대상(지난달 수강생)일 때만 보여줘요.
export default function ClassTabs({ active }: { active: "class" | "replay" }) {
  const tab = (on: boolean) => `flex-1 rounded-full py-2.5 text-center text-sm font-extrabold ${on ? "bg-sky-deep text-white shadow-[0_3px_0_rgba(18,64,92,0.25)]" : "text-sky-ink"}`;
  return (
    <nav className="flex gap-1 rounded-full bg-white p-1 ring-1 ring-sky-main" aria-label="강의실 선택">
      <Link href="/class" className={tab(active === "class")}>이번 달 강의실</Link>
      <Link href="/class/replay" className={tab(active === "replay")}>지난달 다시보기</Link>
    </nav>
  );
}
