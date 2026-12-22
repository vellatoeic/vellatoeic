// 알림 글자 수 · 눌렀을 때 열 화면 (화면 쪽에서도 쓰는 값이라 따로 둬요)
// 알림을 눌렀을 때 열 화면: 사이트 안 정해진 화면만
export const PUSH_LINKS: { value: string; label: string }[] = [
  { value: "/class", label: "강의실" },
  { value: "/notices", label: "공지" },
  { value: "/special", label: "특강" },
  { value: "/class/files", label: "자료실" },
  { value: "/", label: "첫 화면" },
];
export const safePushLink = (v: string | null | undefined) => PUSH_LINKS.find((l) => l.value === v)?.value ?? "/";
export const PUSH_TITLE_MAX = 40, PUSH_BODY_MAX = 120;
