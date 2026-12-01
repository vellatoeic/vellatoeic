// 숙제 글 모양 (2026-12-01 Vella: 카페에 올리던 글 그대로 붙여 넣으면 강의실 디자인으로)
// 쓰는 법: 'RC' / 'LC'만 쓴 줄 = 과목 제목 · '1. …'처럼 번호로 시작하는 줄 = 숙제 항목 · 그 아래 줄 = 설명
//   RC
//   1. 개념집 진도 복습
//   별표 위주 필기는 반드시 암기!
//   2. 문제집 5p 풀기
//   LC
//   1. 영어발음 뽀개기
export type HwItem = { no: string | null; title: string; notes: string[] };
export type HwSection = { subject: "RC" | "LC" | null; items: HwItem[] };

const SUBJECT = /^[\s[\](){}<>■□▶▷#*|·:\-–—]*(RC|LC)[\s[\](){}<>■□▶▷#*|·:\-–—]*$/i;
const NUMBERED = /^\s*(\d{1,2})\s*[.)]\s*(.+)$/;

export function homeworkSections(body: string): HwSection[] {
  const out: HwSection[] = [];
  let cur: HwSection | null = null;
  for (const raw of body.replace(/\r/g, "").split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const s = line.match(SUBJECT);
    if (s) { cur = { subject: s[1].toUpperCase() as "RC" | "LC", items: [] }; out.push(cur); continue; }
    if (!cur) { cur = { subject: null, items: [] }; out.push(cur); }
    const n = line.match(NUMBERED);
    if (n) cur.items.push({ no: n[1], title: n[2].trim(), notes: [] });
    else if (cur.items.length > 0) cur.items.at(-1)!.notes.push(line);
    else cur.items.push({ no: null, title: line, notes: [] });
  }
  return out.filter((x) => x.items.length > 0);
}

// RC 단과는 RC 숙제만, LC 단과는 LC 숙제만 (과목 제목이 없는 글은 모두에게)
export function sectionsForTrack(sections: HwSection[], track: string): HwSection[] {
  if (track !== "rc" && track !== "lc") return sections;
  const mine = track.toUpperCase();
  return sections.filter((x) => x.subject === null || x.subject === mine);
}

// 글 속 주소(https://…)가 있는 줄 → 버튼. 예) '답안 확인 https://blog.naver.com/…' → [답안 확인 ↗]
export function linkOf(line: string): { label: string; url: string } | null {
  const m = line.match(/https?:\/\/[^\s)]+/);
  if (!m) return null;
  const label = line.replace(m[0], "").replace(/[\s:·\-–—>→]+$/g, "").replace(/^[\s:·\-–—>→]+/g, "").trim();
  return { label: label || "링크 열기", url: m[0] };
}
