// 알림 받을 학생 고르기 (2026-12-22 Vella: 전체 · 특정 반 · 특정 학생). 계산만 해요 · 테스트 tests/push.test.ts
// 알림은 개인번호(student_no)로 보내요: 같은 학생의 기기 여러 대에 함께 가고, 달이 바뀌어도 이어져요.
import { canWatch, covers, type ClassDays } from "./access";
import type { CrossMove } from "./cross";
import type { Application, Lecture } from "./db";

export type Audience = {
  scope: "all" | "class" | "students";
  courses?: string[]; // start · solve · intensive
  slots?: string[]; // am · af · pm
  kinds?: string[]; // onsite · online
  nos?: string[]; // 특정 학생 개인번호
};
type App = Pick<Application, "course" | "slot" | "kind" | "status" | "student_no">;

const uniq = (list: (string | null | undefined)[]) => [...new Set(list.filter((x): x is string => !!x))];

// 그 달 납부 완료 학생 중 대상인 학생의 개인번호. 반·시간·수강 형태는 고른 것만 따져요(안 고르면 모두).
export function audienceNos(apps: App[], aud: Audience): string[] {
  const paid = apps.filter((a) => canWatch(a as Application));
  if (aud.scope === "students") { const pick = new Set(aud.nos ?? []); return uniq(paid.map((a) => a.student_no)).filter((n) => pick.has(n)); }
  if (aud.scope === "all") return uniq(paid.map((a) => a.student_no));
  const has = (list: string[] | undefined, v: string | null) => !list || list.length === 0 || (!!v && list.includes(v));
  return uniq(paid.filter((a) => has(aud.courses, a.course) && has(aud.slots, a.slot) && has(aud.kinds, a.kind)).map((a) => a.student_no));
}

const COURSE: Record<string, string> = { start: "시작반", solve: "문풀반", intensive: "속성반" };
const SLOT: Record<string, string> = { am: "오전반", af: "오후반", pm: "저녁반" };
const KIND: Record<string, string> = { onsite: "현장", online: "불라방" };
export function audienceLabel(aud: Audience): string {
  if (aud.scope === "all") return "전체";
  if (aud.scope === "students") return `학생 ${aud.nos?.length ?? 0}명 지정`;
  const part = (list: string[] | undefined, names: Record<string, string>) => (list?.length ? list.map((x) => names[x] ?? x).join("·") : null);
  return [part(aud.courses, COURSE), part(aud.slots, SLOT), part(aud.kinds, KIND)].filter(Boolean).join(" / ") || "전체";
}

// 방송이 올라왔을 때 알릴 불라방 학생: 그 강의를 볼 수 있는 학생(반 · 과목 · 격일반 회차) 중 수강 시간이 같은 불라방 학생만
// moves = 그날 교차수강을 신청한 학생 (그 시간 방송도 알려요)
// (다른 시간대 학생은 교차로 들을 수는 있지만 알림은 자기 시간 방송만 — 하루에 알림이 두 배로 가지 않게)
export function liveNos(apps: Application[], lectures: Lecture[], days?: ClassDays, moves: CrossMove[] = []): string[] {
  return uniq(apps.filter((a) => a.kind === "online" && lectures.some((l) => (!a.slot || !l.slot || a.slot === l.slot || moves.some((m) => m.app_id === a.id && m.slot === l.slot)) && covers(a, l, days))).map((a) => a.student_no));
}

export { PUSH_LINKS, PUSH_BODY_MAX, PUSH_TITLE_MAX, safePushLink } from "./pushLinks";
