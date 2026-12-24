// 같은 학생의 다른 달 신청 찾기 (다시보기 수강권 대상 판단 · 수강 이력용): 개인번호 → 카카오·구글 학생 번호 → 둘 다 없으면 같은 이름
type Who = { id: string; name: string; student_no?: number | string | null; account_id?: string | null };
export function sameStudent(a: Who, b: Who) {
  if (a.id === b.id) return false;
  if (a.student_no && b.student_no) return String(a.student_no) === String(b.student_no);
  if (a.account_id && b.account_id) return a.account_id === b.account_id;
  return a.name.replace(/\s/g, "") === b.name.replace(/\s/g, "");
}
