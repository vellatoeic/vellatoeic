// 문풀반 스터디 인증 (SQL 73, 2026-12-04 Vella: 카페 '문풀반 스터디 인증' 게시판 대신 사이트에서)
// 대상 = 문풀반 RC를 듣는 학생: 문풀반 종합 · 격일 · RC 단과 + 속성반 (LC 단과는 아님)
export function studyEligible(a: { course: string; track: string }): boolean {
  return a.course === "intensive" || (a.course === "solve" && a.track !== "lc");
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
  return [...count].map(([no, c]) => ({ no, count: c })).sort((a, b) => b.count - a.count || a.no - b.no);
}
