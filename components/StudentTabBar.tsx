"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isVacation, thisMonthKST } from "@/lib/config";
import DeviceTouch from "./DeviceTouch";

// 학생 화면 아래 메뉴 막대 (휴대폰 · 2026-12-22 Vella: 강의실 / 라이브 / 교차수강 / 내 정보 — 2026-12-30 순서 바꿈, 공지사항은 맨 위 종 버튼). 컴퓨터에서는 숨겨요.
// 아이콘은 Vella가 힉스필드로 만든 그림(public/img/nav). 첫 화면은 위쪽 로고, 테스트·특강은 강의실과 ☰ 메뉴에서 들어가요.
const ITEMS: [string, string, string][] = [
  ["/class", "class", "강의실"],
  ["/live", "live", "라이브"],
  ["/me", "me", "내 정보"],
];
// 교차수강 칸은 신청받는 달(방학 달)과 그 앞달에만 (2026-12-30 Vella)
const CROSS: [string, string, string] = ["/class/cross", "cross", "교차수강"];
function crossOn() {
  const m = thisMonthKST();
  const [y, n] = m.split("-").map(Number);
  return isVacation(m) || isVacation(n === 12 ? `${y + 1}-01` : `${y}-${String(n + 1).padStart(2, "0")}`);
}
// appOnly = 홈 화면에 추가한 앱으로 열었을 때만 (소개 첫 화면 · 로그인 화면, 2026-12-30)
export default function StudentTabBar({ appOnly = false }: { appOnly?: boolean }) {
  const path = usePathname();
  const items = crossOn() ? [...ITEMS.slice(0, 2), CROSS, ITEMS[2]] : ITEMS;
  const now = items.filter(([href]) => path === href || path.startsWith(href + "/")).sort((a, b) => b[0].length - a[0].length)[0]?.[0]; // 가장 긴 주소 하나만 켜요
  return (
    <nav className={appOnly ? "tabbar app-only" : "tabbar"} aria-label="학생 메뉴">
      {items.map(([href, icon, label]) => (
        <Link key={href} href={href} aria-current={href === now ? "page" : undefined}>
          <img src={icon === "cross" ? "/img/icons/calendar.png" : `/img/nav/${icon}.png`} alt="" />
          {label}
        </Link>
      ))}
      {!appOnly && <DeviceTouch />}
    </nav>
  );
}
