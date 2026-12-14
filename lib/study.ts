// 문풀반 스터디 인증 (SQL 73, 2026-12-04 Vella: 카페 '문풀반 스터디 인증' 게시판 대신 사이트에서)
// 대상 = 문풀반 RC를 듣는 학생: 문풀반 종합 · 격일 · RC 단과 + 속성반 (LC 단과는 아님)
export function studyEligible(a: { course: string; track: string }): boolean {
  return a.course === "intensive" || (a.course === "solve" && a.track !== "lc");
}
// 조 스터디 / 셀프 스터디 (2026-12-07 Vella): 조 스터디 = 현장 학생이 수업 전 30분 모여서, 조마다 조장이 하나만 인증.
// 못 오는 학생은 셀프 스터디로 혼자 인증 — 불라방, 그리고 앞 시간에 시작반 수업이 있는 오전 속성반은 처음부터 '셀프'가 골라져 있어요(바꿀 수 있어요).
export function selfStudyDefault(a: { course: string; kind: string; slot?: string | null }): boolean {
  return a.kind === "online" || (a.course === "intensive" && (a.slot === "am" || a.slot === "af"));
}
// 막힌 문제 번호 글 → 번호 목록 ('105, 112번 · 118~120' → [105, 112, 118, 119, 120])
export function stuckNumbers(text: string): number[] {
  const out = new Set<number>();
  for (const t of text.matchAll(/(\d{1,3})\s*[-~–]\s*(\d{1,3})|(\d{1,3})/g)) {
    if (t[3]) out.add(Number(t[3]));
    else { const a = Number(t[1]), b = Number(t[2]); if (b >= a && b - a <= 30) for (let n = a; n <= b; n++) out.add(n); }
  }
  return [...out].filter((n) => n >= 1 && n <= 200).sort((a, b) => a - b);
}
// 쌤 화면: 번호별 인원 (많은 순 · 같으면 번호순)
export function stuckTally(texts: string[]): { no: number; count: number }[] {
  const count = new Map<number, number>();
  for (const t of texts) for (const n of stuckNumbers(t)) count.set(n, (count.get(n) ?? 0) + 1);
  return [...count].map(([no, c]) => ({ no, count: c })).sort((a, b) => a.no - b.no); // 번호 순서 (2026-12-09 Vella) · 여러 조가 막힌 번호는 화면에서 진하게
}
