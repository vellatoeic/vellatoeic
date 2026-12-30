// 학생에게 저절로 뜨는 안내 (2026-12-02 Vella: 쌤이 따로 챙기지 않아도 사이트가 먼저 알려 주기)
//   ① 숙제: 낼 수 있는 숙제(기한이 안 지남)를 아직 안 냈으면 → '○/○ 숙제 · 오늘까지'
//   ② 결석: 가장 최근 지난 수업에 출석 기록이 없으면 → '○/○ 수업에 출석 기록이 없어요 · 강의 다시 보기'
// DB 없이 계산해요 (테스트 tests/student-nudges.test.ts).
import { homeworkDeadlineDay } from "./schedule";
import { CHAT_ON_SITE, SLOGAN } from "./config";

export type Nudge = { kind: "homework" | "absent"; day: string; title: string; sub: string };
const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
const DOW = "일월화수목금토";
const label = (d: string) => `${md(d)}(${DOW[new Date(`${d}T00:00:00Z`).getUTCDay()]})`;

/**
 * @param days 이 학생이 듣는 수업일 (중간 등록생은 첫 수업일부터, 날짜순)
 * @param attended 출석한 날짜들 · @param homework 숙제를 낸(별·제출 기록이 있는) 날짜들
 */
export function studentNudges(days: string[], attended: Set<string>, homework: Set<string>, today: string): Nudge[] {
  const sorted = [...new Set(days)].sort();
  const last = sorted.at(-1);
  const out: Nudge[] = [];
  if (!last || today > last) return out; // 종강 뒤에는 지난달 숙제·결석을 재촉하지 않아요 (다음 달은 새로 시작 · 연장권 학생도)

  // ① 아직 낼 수 있는 숙제 (마지막 수업일은 숙제 없음). 가장 급한 것 하나만.
  const open = sorted.filter((d) => d <= today && d !== last && !homework.has(d) && homeworkDeadlineDay(d, sorted) >= today);
  if (open.length > 0) {
    const d = open[0];
    const due = homeworkDeadlineDay(d, sorted);
    out.push({ kind: "homework", day: d, title: `${label(d)} 숙제를 아직 안 냈어요`, sub: due === today ? "오늘까지 내면 별 스티커를 받아요" : `${label(due)}까지 내면 별 스티커를 받아요` });
  }

  // ② 가장 최근 지난 수업 결석 (오늘 수업은 아직 진행 중일 수 있어 세지 않아요)
  const past = sorted.filter((d) => d < today);
  const recent = past.at(-1);
  if (recent && !attended.has(recent)) {
    out.push({ kind: "absent", day: recent, title: `${label(recent)} 수업에 출석 기록이 없어요`, sub: "스티커판에서 그날을 누르면 강의를 다시 볼 수 있어요" });
  }
  return out;
}

// ── 팝업 (2026-12-08 Vella): 오래 결석 · 숙제 3번 연속 미제출 · 중간 등록생 환영 ──────────────
const dayGap = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);

/** 출석을 1주일 넘게 안 했는지: 마지막 출석일(없으면 내 첫 수업일)부터 1주일이 넘었고 그 사이 지난 수업이 있어요. 오늘 출석했으면 아님. */
export function longAbsence(days: string[], attended: Set<string>, today: string): { since: string | null; missed: number } | null {
  const sorted = [...new Set(days)].sort().filter((d) => d <= today);
  if (sorted.length === 0) return null;
  const last = sorted.filter((d) => attended.has(d)).at(-1) ?? null;
  const missed = sorted.filter((d) => d < today && (!last || d > last)).length;
  if (missed === 0) return null;
  const gap = dayGap(last ?? sorted[0], today);
  return (last ? gap > 7 : gap >= 7) ? { since: last, missed } : null;
}

/** 숙제를 n번 연속 안 냈는지: 기한이 지난 숙제 중 가장 최근 n개가 모두 미제출 (개강일 · 마지막 수업일은 숙제 없음). */
export function homeworkGap(days: string[], homework: Set<string>, today: string, opening = "", n = 3): string[] | null {
  const sorted = [...new Set(days)].sort();
  const last = sorted.at(-1);
  const due = sorted.filter((d) => d !== last && d !== opening && homeworkDeadlineDay(d, sorted) < today);
  const recent = due.slice(-n);
  return recent.length === n && recent.every((d) => !homework.has(d)) ? recent : null;
}

export type PopupChat = { url: string; code: string; month: number };
export type StudentPopup = {
  key: string; // 기기에 기억하는 열쇠 (결석·숙제는 날짜별 = 하루 한 번, 환영은 한 번)
  kind: "welcome" | "absent" | "homework";
  title: string;
  body: string;
  steps?: { title: string; text: string; must?: boolean }[];
  chat?: PopupChat | null;
  href: string;
  cta: string;
  close: string;
};

/**
 * @param days 이 학생이 듣는 수업일(공휴일 제외, 중간 등록생은 첫 수업일부터) · @param opening 그 반 개강일
 * @param missionDone 첫 수업 미션을 다 했는지 · @param chat 지금 들어갈 수 있는 단톡방
 */
export function studentPopups(p: {
  name: string; cohort: string; appId: string; days: string[]; opening: string;
  attended: Set<string>; homework: Set<string>; missionDone: boolean;
  chat?: PopupChat | null; today: string;
}): StudentPopup[] {
  const out: StudentPopup[] = [];
  const first = [...p.days].sort()[0];
  if (!first || p.today > [...p.days].sort().at(-1)!) return out; // 종강 뒤에는 안 떠요
  const month = Number(p.cohort.slice(5, 7));

  // ① 중간 등록생 환영: 개강일 뒤에 첫 수업을 듣는 학생. 첫 수업 뒤 1주일까지, 미션을 안 했으면 그 뒤에도.
  if (p.opening && first > p.opening && (!p.missionDone || dayGap(first, p.today) <= 7)) {
    out.push({
      key: `vella-welcome-new:${p.cohort}:${p.appId}`,
      kind: "welcome",
      title: `${p.name}님, 환영해요!`,
      body: `${month}월 벨라토익에 오신 걸 환영해요.\n중간에 합류해도 걱정 없어요. 아래 ${CHAT_ON_SITE ? "네" : "세"} 가지만 먼저 해 주세요!`,
      steps: [
        { title: "첫 수업 미션", text: "자기소개 · 블로그 서로이웃 · 인스타 팔로우 3가지예요. 모든 수강생이 꼭 해야 해요!", must: true },
        ...(CHAT_ON_SITE ? [{ title: "단톡방 들어가기", text: p.chat ? "공지와 자료가 단톡방에 올라와요. 아래 노란 버튼으로 바로 들어가요." : "공지와 자료가 단톡방에 올라와요. 첫 화면의 단톡방 카드에서 들어가요." }] : []),
        { title: "수업 보기", text: "강의실 스티커판 달력에서 날짜를 누르면 그날 강의가 나와요. 등록 전 수업(점선 칸)도 모두 볼 수 있어요." },
        { title: "숙제 확인", text: "같은 날짜 칸의 강의 아래에 숙제가 있어요. 사진을 올리면 별 스티커가 붙어요." },
      ],
      chat: p.chat ?? null,
      href: "/mission",
      cta: "첫 수업 미션 하러 가기",
      close: "확인했어요",
    });
  }

  // ② 1주일 넘게 출석이 없어요
  const gone = longAbsence(p.days, p.attended, p.today);
  if (gone) {
    out.push({
      key: `vella-absent-popup:${p.today}`,
      kind: "absent",
      title: `${p.name}님 어디로..`,
      body: `${gone.since ? `${label(gone.since)} 이후로` : "아직"} 출석 기록이 없어요.\n${SLOGAN}!\n놓친 수업은 스티커판에서 다시 볼 수 있어요. 오늘부터 다시 같이 달려요.`,
      href: "/class#sticker",
      cta: "놓친 수업 보러 가기",
      close: "나중에 할게요",
    });
  }

  // ③ 숙제 3번 연속 미제출
  if (homeworkGap(p.days, p.homework, p.today, p.opening)) {
    out.push({
      key: `vella-hw-popup:${p.today}`,
      kind: "homework",
      title: "숙제가 3일째 비어 있어요!",
      body: `${p.name}님, 최근 숙제 3개가 아직 안 들어왔어요.\n숙제가 쌓이면 점수도 멈춰요. 오늘 숙제부터 하나씩 다시 시작해요.\n기한 안에 올리면 별 스티커도 받아요!`,
      href: "/class#sticker",
      cta: "오늘 숙제 하러 가기",
      close: "나중에 할게요",
    });
  }
  return out;
}
