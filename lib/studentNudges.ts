// 학생에게 저절로 뜨는 안내 (2026-12-02 Vella: 쌤이 따로 챙기지 않아도 사이트가 먼저 알려 주기)
//   ① 숙제: 낼 수 있는 숙제(기한이 안 지남)를 아직 안 냈으면 → '○/○ 숙제 · 오늘까지'
//   ② 결석: 가장 최근 지난 수업에 출석 기록이 없으면 → '○/○ 수업에 출석 기록이 없어요 · 강의 다시 보기'
// DB 없이 계산해요 (테스트 tests/student-nudges.test.ts).
import { homeworkDeadlineDay } from "./schedule";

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
