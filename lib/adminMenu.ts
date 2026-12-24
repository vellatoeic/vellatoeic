// ── 관리 화면 메뉴 묶음 (한곳에서 정해요) ──
// 관리 화면 위쪽 탭(app/admin/AdminTabs.tsx)과 ☰ 강사 메뉴(components/SiteMenu.tsx)가 같은 묶음·같은 순서를 써요.
// 2026-11-29 Vella: 탭 13개를 한 줄에 늘어놓지 않고, 하는 일 순서의 묶음으로 나눠요(지금 5개). 화면·기능은 그대로예요.
export type AdminKey = "apps" | "roster" | "students" | "stamps" | "lectures" | "schedule" | "special" | "delivery" | "audio" | "faq" | "tests" | "notices" | "scores" | "qr" | "ops" | "cross" | "push" | "replay";
export type AdminItem = { key: AdminKey; href: string; icon: string; label: string };
export type AdminGroup = { id: string; title: string; hint: string; items: AdminItem[] };

export const ADMIN_GROUPS: AdminGroup[] = [
  {
    id: "signup", title: "신청 · 교재", hint: "신청 확인 · 입금 · 교재 지급과 발송",
    items: [
      { key: "apps", href: "/admin", icon: "clipboard", label: "신청 관리" },
      { key: "roster", href: "/admin/roster", icon: "school", label: "현장 명단" },
      { key: "delivery", href: "/admin/delivery", icon: "parcel", label: "불라방" },
      { key: "students", href: "/admin/students", icon: "people", label: "학생 명단" },
    ],
  },
  {
    id: "daily", title: "매일 수업", hint: "출석 · 숙제 · 강의 링크 · 테스트",
    items: [
      { key: "lectures", href: "/admin/lectures", icon: "live", label: "강의 관리" }, // 2026-12-17 Vella: 강의 관리를 출석·숙제 앞으로
      { key: "stamps", href: "/admin/stamps", icon: "homework", label: "출석·숙제" },
      { key: "tests", href: "/admin/tests", icon: "stopwatch", label: "오늘의 테스트" },
      { key: "qr", href: "/admin/qr", icon: "qr", label: "QR 출석" },
      { key: "cross", href: "/admin/cross", icon: "calendar", label: "교차수강" },
    ],
  },
  {
    id: "month", title: "한 달 준비", hint: "일정표 · 특강 · 자료실 · LC 음원",
    items: [
      { key: "schedule", href: "/admin/schedule", icon: "calendar", label: "일정표" },
      { key: "special", href: "/admin/special", icon: "mic", label: "특강 관리" },
      { key: "audio", href: "/admin/audio", icon: "headphones", label: "자료실·음원" },
      { key: "replay", href: "/admin/replay", icon: "live", label: "다시보기 수강권" }, // 2026-12-24 Vella: 지난달 다시보기 수강권을 학생에게 직접 넣기
    ],
  },
  {
    id: "talk", title: "성적 · 소통", hint: "모의고사 · 공지 · 자주 묻는 질문",
    items: [
      { key: "scores", href: "/admin/scores", icon: "trophy", label: "모의고사" },
      { key: "notices", href: "/admin/notices", icon: "megaphone", label: "공지" },
      { key: "push", href: "/admin/push", icon: "bell", label: "알림 보내기" }, // 2026-12-22 Vella: 전체 · 반 · 특정 학생에게 휴대폰 알림
      { key: "faq", href: "/admin/faq", icon: "book", label: "FAQ" },
    ],
  },
  {
    // 2026-12-14 Vella: 알게 된 경로 집계 등 운영에 참고할 것을 한곳에
    id: "ops", title: "운영", hint: "등록 경로 · 잠재 고객 · 이어 듣기",
    items: [
      { key: "ops", href: "/admin/ops", icon: "settings", label: "운영 현황" },
    ],
  },
];

export const groupOf = (key: AdminKey) => ADMIN_GROUPS.find((g) => g.items.some((i) => i.key === key)) ?? ADMIN_GROUPS[0];
