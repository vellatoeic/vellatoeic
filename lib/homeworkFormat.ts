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

// 답안 사진 접어 두기 (2026-12-03 Vella: 단어 테스트를 보고 나서 채점하게):
// 글에 '[단어 테스트 답안]'처럼 대괄호 안에 '답안'이 들어간 줄이 있으면, 그 글에 붙인 사진은 바로 보이지 않고
// [단어 테스트 답안 보기] 버튼을 눌러야 펼쳐져요. 그 줄 자체는 숙제 항목으로 보여주지 않아요.
const ANSWER = /^\s*\[([^\]]*답안[^\]]*)\]\s*$/;
export function answerLabel(body: string): string | null {
  for (const raw of body.replace(/\r/g, "").split("\n")) { const m = raw.match(ANSWER); if (m) return m[1].trim(); }
  return null;
}

export function homeworkSections(body: string): HwSection[] {
  const out: HwSection[] = [];
  let cur: HwSection | null = null;
  for (const raw of body.replace(/\r/g, "").split("\n")) {
    const line = raw.trim();
    if (!line || ANSWER.test(line)) continue;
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

// 어느 날 숙제 글을 보여줄지 (2026-12-01 Vella):
// 주 4일반·단과·속성반 = 그 수업일의 글. 격일반 = 내 수업 '다음 수업일'(내가 안 듣는 날)에 올라온 글 —
// 예: 월수반은 DAY 1을 듣고 DAY 2에 올라온 숙제를 한 뒤 DAY 3을 들어요. 다음 수업일이 없으면(마지막) null.
export function homeworkSourceDay(lessonDay: string, allDays: string[], alt: boolean): string | null {
  if (!alt) return lessonDay;
  return [...allDays].sort().find((d) => d > lessonDay) ?? null;
}
