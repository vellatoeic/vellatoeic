// 이전 버전 교재를 받은 학생 (2026-12-28 Vella: 문풀반 RC 교재를 새로 고쳤는데, 먼저 나간 2권은 문제는 같고 단어 테스트 답안만 달라요).
// 표시한 학생에게만 [답안 확인] 옆에 '내 교재 단어 답안' 버튼이 하나 더 보여요. 나머지 학생은 지금처럼 [답안 확인]만.
// 저장: settings old_book:기수(신청 id, 쉼표) · old_answer_url:기수(이전 교재 단어 답안 글). 달마다 따로라 다음 달에는 저절로 비어 있어요.
export const OLD_BOOK_LABEL = "내 교재 단어 답안";
export const oldBookKey = (cohort: string) => `old_book:${cohort}`;
export const oldAnswerKey = (cohort: string) => `old_answer_url:${cohort}`;
export const oldBookIds = (value: string) => [...new Set(value.split(",").map((x) => x.trim()).filter(Boolean))];

type App = { id: string; course: string; track: string };
// 문풀반 RC 교재를 받는 학생만 (문풀반 종합 · 격일 · RC 단과 + 속성반)
export const usesSolveRc = (a: Omit<App, "id">) => a.course === "intensive" || (a.course === "solve" && a.track !== "lc");

export function oldBookAnswer(a: App, marked: string, url: string): { label: string; url: string; course: string } | null {
  return url && usesSolveRc(a) && oldBookIds(marked).includes(a.id) ? { label: OLD_BOOK_LABEL, url, course: "solve" } : null;
}
