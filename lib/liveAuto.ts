// 유튜브 방송 자동 연결 규칙 (2026-12-22 Vella). 화면·유튜브 호출 없이 계산만 해요 · 테스트 tests/live-auto.test.ts
// - 방송은 수업마다 하나씩 따로 켜요(끄고 다시 켬). 정해진 시각보다 일찍(10분쯤) 또는 늦게(20분쯤) 켜질 수 있어요.
// - 방송이 어느 수업 것인지는 '지금 시각'이 아니라 그 방송이 '켜진 시각'으로 정해요.
//   → 앞 수업이 늦게 끝나 다음 수업 시간을 넘겨도, 켜져 있는 앞 방송이 다음 수업 링크로 또 올라가지 않아요.
// - 한 번 올라간 방송(영상)은 다른 수업 칸에 다시 올리지 않아요.
import { defaultTitle, targetsOf, type BoardRow } from "./lectureBoard";

export const EARLY_MIN = 15; // 정해진 시각보다 이만큼 일찍 켠 방송까지 그 수업 것으로 봐요

const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const kst = (iso: string) => new Date(Date.parse(iso) + 9 * 3600 * 1000).toISOString();
export const kstDay = (iso: string) => kst(iso).slice(0, 10);
export const kstHHMM = (iso: string) => kst(iso).slice(11, 16);

// 그 시각에 켠 방송의 수업 칸: (시작 15분 전) ≤ 켠 시각인 칸 중 가장 늦은 칸. 그 칸 수업이 이미 끝난 뒤에 켰으면 수업 방송이 아니에요.
export function rowForStart(rows: BoardRow[], hhmm: string): BoardRow | null {
  const t = toMin(hhmm);
  const row = [...rows].sort((a, b) => toMin(a.from) - toMin(b.from)).filter((r) => toMin(r.from) - EARLY_MIN <= t).at(-1);
  return row && t <= toMin(row.to) ? row : null;
}

export type Cast = { id: string; start: string; privacy: string }; // start = 방송이 실제로 켜진 시각(ISO)
type Have = { youtube_id: string; course: string; part: string; slot: string | null };

// 지금 유튜브를 확인할 필요가 있는지: 수업 칸 시간(15분 전 ~ 끝) 안일 때만. registered = 그 칸에 오늘 강의가 이미 있음
export function currentWindow(rows: BoardRow[], nowHHMM: string, todays: Have[]): { row: BoardRow; registered: boolean } | null {
  const row = rowForStart(rows, nowHHMM);
  return row ? { row, registered: hasRow(row, todays) } : null;
}
const hasRow = (row: BoardRow, todays: Have[]) => targetsOf(row).some((t) => todays.some((l) => l.course === t.course && l.part === t.part && l.slot === t.slot));

// 올릴 것 고르기: 오늘 켠 방송만 · 비공개 제외 · 이미 올라간 영상 제외 · 수업 칸에 안 맞는 방송 제외
// again = 그 칸에 오늘 강의가 이미 있는데 다른 영상(수업 중 방송이 끊겨 다시 켠 경우) → 제목에 '(이어서)'
export function planAuto(rows: BoardRow[], casts: Cast[], today: string, todays: Have[], no: (row: BoardRow) => number | null) {
  const have = [...todays];
  const out: { row: BoardRow; cast: Cast; title: string }[] = [];
  for (const cast of [...casts].sort((a, b) => a.start.localeCompare(b.start))) {
    if (!cast.id || !cast.start || kstDay(cast.start) !== today) continue;
    if (cast.privacy === "private") continue; // 비공개 방송은 학생이 못 봐요
    if (have.some((l) => l.youtube_id === cast.id)) continue;
    const row = rowForStart(rows, kstHHMM(cast.start));
    if (!row) continue;
    const again = hasRow(row, have);
    out.push({ row, cast, title: `${defaultTitle(row, today, no(row))}${again ? " (이어서)" : ""}` });
    for (const t of targetsOf(row)) have.push({ youtube_id: cast.id, ...t });
  }
  return out;
}
