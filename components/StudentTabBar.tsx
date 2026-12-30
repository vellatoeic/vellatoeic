"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// 학생 화면 아래 메뉴 막대 (휴대폰 · 2026-12-22 Vella: 강의실 / 공지사항 / 라이브 / 내정보). 컴퓨터에서는 숨겨요.
// 아이콘은 Vella가 힉스필드로 만든 그림(public/img/nav). 첫 화면은 위쪽 로고, 테스트·특강은 강의실과 ☰ 메뉴에서 들어가요.
const ITEMS: [string, string, string][] = [
  ["/class", "class", "강의실"],
  ["/notices", "notice", "공지사항"],
  ["/live", "live", "라이브"],
  ["/me", "me", "내정보"],
];
// appOnly = 홈 화면에 추가한 앱으로 열었을 때만 (소개 첫 화면 · 로그인 화면, 2026-12-30)
export default function StudentTabBar({ appOnly = false }: { appOnly?: boolean }) {
  const path = usePathname();
  return (
    <nav className={appOnly ? "tabbar app-only" : "tabbar"} aria-label="학생 메뉴">
      {ITEMS.map(([href, icon, label]) => (
        <Link key={href} href={href} aria-current={path === href || path.startsWith(href + "/") ? "page" : undefined}>
          <img src={`/img/nav/${icon}.png`} alt="" />
          {label}
        </Link>
      ))}
    </nav>
  );
}
