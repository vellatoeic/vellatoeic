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

// 숙제 사진 장수 (2026-12-04 Vella: 날마다 최대 5장으로 통일 — 전에는 '제출하기' 줄 수만큼 3~8장이었어요)
// 용량 조사(2026-12-04): 사진 1장 평균 157KB · 지금 인원(약 60명)은 5장이어도 한 달 약 0.4GB라 무료 1GB 안. 300명이 되기 전에 보관 기간 · 사진 크기 · 미리보기를 줄여야 해요(CLAUDE.md '숙제 사진 장수').
export const HW_PHOTO_MAX = 5;
// 숙제 칸의 LC 칩 옆에 매일 붙는 빨간 안내 (2026-12-09 Vella: 카페 글의 LC 제목 아래 문구)
export const LC_NOTE = "공부비율 70% 이상";
export function photoLimit(_bodies: string[] = [], _track = "all"): number {
  return HW_PHOTO_MAX;
}

// 시작반 교재 위치 문구 (2026-12-03 Vella): 오답노트는 '개념집' 뒷편, 단어일기는 'RC 교재' 뒷편 — '본 교재'라고 쓴 글은 저장할 때 바꿔요.
export function fixBookNames(course: string, body: string): string {
  if (course !== "start") return body;
  return body.replace(/(RC\s*)?본\s*교재(\s*뒷편에\s*오답노트)/g, "개념집$2").replace(/(RC\s*)?본\s*교재(\s*뒷편)/g, "RC 교재$2");
}

// 풀이 듣고 싶은 문제 (SQL 68, 2026-12-04 Vella: 카페 댓글로 받던 '풀이 듣고 싶은 번호'를 사이트에서):
// 숙제 항목 설명에 '1-18번만 풀기' · '10 11 13번만 풀기'처럼 번호가 적혀 있으면 그 번호들이 학생 화면에 누르는 칩으로 나와요.
// 항목 이름(예: '문제집 11p')이 열쇠. 번호가 없는 항목(예: 'TEST 23 풀기')은 칩이 없어요.
export type RequestItem = { key: string; nos: number[] };
export function requestItems(body: string, track: string): RequestItem[] {
  const out: RequestItem[] = [];
  for (const sec of sectionsForTrack(homeworkSections(body), track)) for (const it of sec.items) {
    const nos = new Set<number>();
    for (const line of [it.title, ...it.notes]) {
      const m = line.match(/^(.*?\d)\s*번/);
      if (!m || !/풀/.test(line)) continue;
      for (const t of m[1].matchAll(/(\d{1,3})\s*[-~–]\s*(\d{1,3})|(\d{1,3})/g)) {
        if (t[3]) nos.add(Number(t[3]));
        else { const a = Number(t[1]), b = Number(t[2]); if (b >= a && b - a <= 60) for (let n = a; n <= b; n++) nos.add(n); }
      }
    }
    const key = it.title.trim().slice(0, 40);
    if (nos.size > 0 && key && !out.some((x) => x.key === key)) out.push({ key, nos: [...nos].sort((a, b) => a - b) });
  }
  return out;
}
// 학생이 보낸 번호를 숙제 글에 있는 번호만 남겨 정리
export function cleanPicks(items: RequestItem[], picks: Record<string, unknown>): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  for (const it of items) {
    const raw = picks[it.key];
    const nos = Array.isArray(raw) ? it.nos.filter((n) => raw.includes(n)) : [];
    if (nos.length) out[it.key] = nos;
  }
  return out;
}
// 쌤 화면: 항목마다 번호별 요청 인원 (많은 순 · 같으면 번호순)
export function tallyRequests(items: RequestItem[], all: Record<string, number[]>[]): { key: string; rows: { no: number; count: number }[]; people: number }[] {
  return items.map((it) => {
    const count = new Map<number, number>();
    let people = 0;
    for (const p of all) { const mine = p[it.key] ?? []; if (mine.length) people++; for (const n of mine) if (it.nos.includes(n)) count.set(n, (count.get(n) ?? 0) + 1); }
    return { key: it.key, people, rows: [...count].map(([no, c]) => ({ no, count: c })).sort((a, b) => a.no - b.no) }; // 번호 순서대로 (2026-12-07 Vella: 수업에서 번호 순서로 풀이)
  });
}

// 단어 테스트 답안 자동 (SQL 67, 2026-12-03 Vella: 숙제가 나갈 때마다 해당 답안을 게시):
// 시작반 숙제 글에 '단어일기 DAY n' 항목이 있고 그 항목에 '테스트'가 적혀 있으면(또는 '[단어 테스트 답안]' 줄이 있으면) VOCA Test n 답안을 붙여요.
export function vocaTestNo(body: string): number | null {
  for (const sec of homeworkSections(body)) for (const it of sec.items) {
    const text = [it.title, ...it.notes].join(" ");
    const m = text.match(/단어\s*일기\s*DAY\s*(\d{1,2})/i);
    if (m && (text.includes("테스트") || answerLabel(body))) return Number(m[1]);
  }
  return null;
}

// 답안 사진 접어 두기 (2026-12-03 Vella: 단어 테스트를 보고 나서 채점하게):
// 글에 '[단어 테스트 답안]'처럼 대괄호 안에 '답안'이 들어간 줄이 있으면, 그 글에 붙인 사진은 바로 보이지 않고
// [단어 테스트 답안 보기] 버튼을 눌러야 펼쳐져요. 그 줄 자체는 숙제 항목으로 보여주지 않아요.
const ANSWER = /^\s*\[([^\]]*답안[^\]]*)\]\s*$/;
export function answerLabel(body: string): string | null {
  for (const raw of body.replace(/\r/g, "").split("\n")) { const m = raw.match(ANSWER); if (m) return m[1].trim(); }
  return null;
}

// 이름 붙은 답안 표 (2026-12-21 Vella: 전치사 2 빈칸 채우기도 단어 테스트처럼 답안 버튼으로 채점):
// 글에 '[전치사 2 답안]' 줄이 있으면 DB(voca_answers · course 'set:전치사 2' · test_no 0)의 표를 [전치사 2 답안 보기]로 접어서 보여줘요.
// '[단어 테스트 답안]'은 예전 뜻(사진 접기) 그대로라 여기서는 빼요. 표가 DB에 없으면 아무것도 안 나와요.
export function answerSetName(body: string): string | null {
  const name = (answerLabel(body) ?? "").replace(/답안/g, "").trim();
  return name && !/단어\s*테스트/.test(name) ? name : null;
}
export const answerSetCourse = (name: string) => `set:${name}`;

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

// 속성반 LC 숙제는 하나만 (2026-12-07 Vella: 시작반·문풀반 글의 LC 숙제가 같은 내용이라 속성반에게 두 번 보여요):
// 같은 날 글들 가운데 LC 묶음이 있는 첫 글만 LC를 남기고, 나머지 글에서는 LC 묶음(제목 줄부터 다음 과목 제목 전까지)을 빼요.
export function dropSubject(body: string, subject: "RC" | "LC"): string {
  const out: string[] = [];
  let skip = false;
  for (const raw of body.replace(/\r/g, "").split("\n")) {
    const s = raw.trim().match(SUBJECT);
    if (s) skip = s[1].toUpperCase() === subject;
    if (!skip) out.push(raw);
  }
  return out.join("\n").trim();
}
export function singleLc(bodies: string[]): string[] {
  let seen = false;
  return bodies.map((b) => {
    const has = homeworkSections(b).some((x) => x.subject === "LC");
    if (!has) return b;
    if (!seen) { seen = true; return b; }
    return dropSubject(b, "LC");
  });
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

// 녹음 숙제 (SQL 111, 2026-12-16 Vella: 'LC에 녹음 숙제라고 적힌 부분'에 녹음 칸): LC 묶음의 항목(제목·설명)에 '녹음'이 있으면 그날은 녹음 숙제가 있는 날.
// RC 단과는 LC 묶음을 안 보니 해당 없어요. 규칙: 사이트에서 바로 녹음 · 1번~4번으로 나눠 · 녹음마다 30초 이상 · 다시 제출 가능 · 사진 + 녹음 4개를 모두 내야 별.
export const REC_COUNT = 4; // 녹음은 늘 1번~4번 네 개 (2026-12-16 Vella: 나눠서 제출)
export const REC_MIN_SECS = 20; // 녹음마다 최소 20초 (2026-12-17 Vella: 30초 → 20초)
export const REC_MAX_SECS = 300; // 한 녹음이 5분이 되면 저절로 멈춰요
export const REC_MIN_VOICE = 0.05; // 소리가 난 시간이 5%도 안 되면 빈 녹음으로 봐요 (억울하게 막히지 않게 느슨하게)
export type RecAudio = { n: number; path: string; secs: number; at: string };
// 녹음 숙제를 다 냈는지: 1번~4번이 모두 있어야 해요
export const recordingsDone = (audios: { n: number }[] | null | undefined) => { const got = new Set((audios ?? []).map((x) => x.n)); for (let n = 1; n <= REC_COUNT; n++) if (!got.has(n)) return false; return true; };
export function hasRecording(body: string, track: string): boolean {
  return sectionsForTrack(homeworkSections(body), track).some((sec) => sec.subject === "LC" && sec.items.some((it) => [it.title, ...it.notes].some((line) => line.includes("녹음"))));
}
// 그 학생이 그 수업일에 보는 숙제 글(반 · 격일반은 다음 수업일 글 · 속성반은 LC 한 번만)에 녹음 숙제가 있는지 — 강의실 화면(app/class/page.tsx postsFor)과 같은 규칙
export function recordingDue(posts: { course: string; day: string; body: string }[], a: { course: string; track: string }, day: string, allDays: string[]): boolean {
  const src = homeworkSourceDay(day, allDays, a.track.startsWith("alt"));
  if (!src) return false;
  const list = posts.filter((x) => x.day === src && (a.course === "intensive" || x.course === a.course)).sort((x, y) => (x.course === "start" ? 0 : 1) - (y.course === "start" ? 0 : 1));
  const bodies = a.course === "intensive" && list.length > 1 ? singleLc(list.map((x) => x.body)) : list.map((x) => x.body);
  return bodies.some((b) => hasRecording(b, a.track));
}
export const recLabel = (secs: number) => (secs < 60 ? `${Math.floor(secs)}초` : `${Math.floor(secs / 60)}분 ${String(Math.floor(secs % 60)).padStart(2, "0")}초`);
