// ── 공지 팝업: 누가 대상인지, 지금 보여줄 공지가 무엇인지 (DB 없이 계산해요. 테스트: tests/notices.test.ts) ──
import type { CourseId, Kind, TimeSlot, Track } from "./config";

// 대상 조건 한 줄. 비어 있는 항목은 '모두'예요. 여러 줄이면 어느 한 줄에라도 맞으면 대상이에요.
// 과목: 종합(all)을 고르면 격일(alt)도 포함돼요.
export type TrackGroup = "all" | "alt" | "rc" | "lc";
export type NoticeTarget = { courses?: CourseId[]; tracks?: TrackGroup[]; kinds?: Kind[]; slots?: TimeSlot[] };
export type NoticeSection = { icon: string; title: string; body: string; gray?: boolean };

export type Notice = {
  id: string;
  title: string;
  to_label: string; // 예: 문풀반 · 현장 수강생 안내
  lead: string; // 첫 문장 (**핵심 문장**은 형광펜)
  sections: NoticeSection[];
  link_label: string | null;
  link_url: string | null; // "@study"면 관리자 설정의 스터디 인증 게시판 링크
  targets: NoticeTarget[]; // 비어 있으면 전체 (로그인 안 한 방문자 포함)
  starts_on: string;
  ends_on: string;
  popup: boolean;
  pinned: boolean;
  repeat_monthly?: boolean; // 매달 반복: 학생 반 개강일(중간 등록생은 첫 수업일)부터 repeat_days일 동안
  repeat_days?: number | null;
  repeat_after_week1?: boolean; // 반복 공지를 개강 1주차 마지막 수업 다음 날부터 띄워요 (SQL 54, 예: 스터디 안내)
  cohort?: string | null; // 대상 수강 월 (예: 2026-12 = 12월 수강생만, 비어 있으면 모든 달 · 반복 공지는 늘 비어 있음, SQL 48)
  created_at: string;
};

// start = 학생 첫 수업일(반복 공지용), cohort = 수업 기수(반복 공지 '확인했어요'는 기수마다 따로)
type Student = { course: CourseId; track: Track; kind: Kind; slot: TimeSlot | null; cohort?: string; start?: string | null; week1End?: string | null }; // week1End = 그 반 개강 주의 마지막 수업일

const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

// '확인했어요' 기록 열쇠: 반복 공지는 공지id+기수, 일반 공지는 공지id
export const readKey = (n: Pick<Notice, "id" | "repeat_monthly">, cohort?: string) => (n.repeat_monthly ? `${n.id}:${cohort ?? ""}` : n.id);
// 기기(브라우저)에 남기는 '봤어요' 기록도 서버와 같은 규칙: 반복 공지는 기수마다 따로
export const seenStorageKey = (n: Pick<Notice, "id" | "repeat_monthly">, cohort?: string) => `vella-notice-seen:${readKey(n, cohort)}`;

export const TRACK_GROUP_LABEL: Record<TrackGroup, string> = { all: "종합(격일 포함)", alt: "격일", rc: "RC 단과", lc: "LC 단과" };

export function trackGroup(t: Track): TrackGroup {
  if (t === "rc" || t === "lc") return t;
  return t === "all" ? "all" : "alt";
}

function ruleMatches(r: NoticeTarget, s: Student) {
  const g = trackGroup(s.track);
  const trackOk = !r.tracks?.length || r.tracks.includes(g) || (g === "alt" && r.tracks.includes("all"));
  return (!r.courses?.length || r.courses.includes(s.course))
    && trackOk
    && (!r.kinds?.length || r.kinds.includes(s.kind))
    && (!r.slots?.length || (s.slot !== null && r.slots.includes(s.slot)));
}

// 전체 공지 = 조건 없음 + 모든 달 (로그인 안 한 방문자에게도 보여요). 수강 월을 고른 공지는 그 달 수강생만.
export const isForEveryone = (n: Pick<Notice, "targets" | "cohort">) => n.targets.length === 0 && !n.cohort;

// 학생(신청 여러 개면 하나라도)이 대상인지. 로그인 안 한 방문자(students 빈 배열)는 '전체' 공지만.
// 수강 월을 고른 공지(2026-11-28 Vella: 신규생에게 지난달 공지는 안 보여요)는 그 달 신청으로만 판단해요.
// others = 수업 기수가 아닌 다른 달 신청(예: 11월 수업 중인 학생의 12월 신청) — 수강 월 공지에서만 같이 봐요.
// 그 반 수업일 중 개강 주(첫 수업일이 있는 주, 월요일 시작)의 마지막 수업일
export function week1LastDay(classDays: string[]): string | null {
  const days = [...new Set(classDays)].sort();
  if (days.length === 0) return null;
  const wk = (d: string) => { const t = Date.parse(`${d}T00:00:00Z`); return t - ((new Date(t).getUTCDay() + 6) % 7) * 86400000; };
  return days.filter((d) => wk(d) === wk(days[0])).at(-1) ?? null;
}

// 4일차 수업일 (2026-12-04 Vella: 스터디 안내는 매달 4일차 수업이 끝난 뒤 ~ 5일차 수업 전에 뜨게):
// 그 달 주 4일 수업일 순서의 네 번째 날. 수업일이 4일보다 적으면(일정표 미저장 등) 1주차 마지막 수업일.
export function day4Of(fullDays: string[]): string | null {
  return [...new Set(fullDays)].sort()[3] ?? week1LastDay(fullDays);
}

export function noticeMatches(n: Pick<Notice, "targets" | "cohort">, students: Student[], others: Student[] = []) {
  const pool = n.cohort ? [...students, ...others].filter((s) => s.cohort === n.cohort) : students;
  if (n.cohort && pool.length === 0) return false;
  if (n.targets.length === 0) return true;
  return pool.some((s) => n.targets.some((r) => ruleMatches(r, s)));
}

export const isLive = (n: Pick<Notice, "starts_on" | "ends_on">, today: string) => n.starts_on <= today && today <= n.ends_on;

// 이 학생에게 지금 게시 중인지: 반복 공지는 학생 개강일부터 n일 동안, 일반 공지는 게시 기간
export function liveFor(n: Notice, students: Student[], today: string) {
  if (!n.repeat_monthly) return isLive(n, today);
  if (n.starts_on > today) return false;
  const days = Math.max(1, n.repeat_days ?? 7);
  // 시작: 개강일(첫 수업일) 또는 '4일차 수업이 끝난 뒤'(그 달 4일차 수업 다음 날 — week1End에 4일차 날짜가 들어와요, 격일반·중간 등록생도 같은 날). 끝: 개강일부터 n일
  return students.some((s) => {
    if (!s.start) return false;
    const from = n.repeat_after_week1 ? (s.week1End ? addDays(s.week1End, 1) : s.start) : s.start;
    return from <= today && today <= addDays(s.start, days - 1);
  });
}

// 지금 띄울 팝업: 게시 중 · 팝업 · 대상 · 아직 확인 안 함. 최신순 (상단 고정 먼저)
export function popupNotices<N extends Notice>(all: N[], students: Student[], readIds: Set<string>, today: string, others: Student[] = []) {
  const cohort = students[0]?.cohort;
  return sortNotices(all.filter((n) => n.popup && liveFor(n, students, today) && noticeMatches(n, students, others) && !readIds.has(readKey(n, cohort))));
}

export function sortNotices<N extends Notice>(list: N[]) {
  return [...list].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.created_at.localeCompare(a.created_at));
}

// 끝난 일반 공지 (게시 기간이 지남). 매달 반복 공지는 끝나지 않아요.
export const noticeEnded = (n: Pick<Notice, "ends_on" | "repeat_monthly">, today: string) => !n.repeat_monthly && n.ends_on < today;

// 공지 목록(🔔): 시작했고 아직 끝나지 않은 공지 중 본인 대상 (끝난 일반 공지는 안 보여요, 기록은 보관)
export function myNotices<N extends Notice>(all: N[], students: Student[], today: string, others: Student[] = []) {
  return sortNotices(all.filter((n) => n.starts_on <= today && !noticeEnded(n, today) && noticeMatches(n, students, others)));
}
