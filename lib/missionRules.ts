// 첫 수업 미션 규칙 (DB 없이 · 테스트 tests/mission-rules.test.ts)
import type { Mission } from "./db";
import { missionHasChat, missionMonthly } from "./config";

// 첫 수업 미션 3개: 소개 · 블로그 서로이웃 · 인스타 팔로우 (네이버 카페 가입은 2026-11-30에 뺐어요: 숙제를 사이트에서 내요. 예전 기록 cafe_at 칸은 그대로 둬요)
export const MISSION_STEPS = ["intro_at", "blog_at", "insta_at"] as const;
export type MissionStep = (typeof MISSION_STEPS)[number];

// cohort를 주면 1월 수업부터의 네 번째 미션(그 달 단톡방 들어가기)까지 세요. 전체 개수는 config missionTotal(cohort).
// 1월 수업부터 소개는 매달 다시: 그 달에 저장해야 완료예요(intro_cohort). 블로그·인스타는 한 번 하면 이어받아요.
export const introDone = (m: Mission | null | undefined, cohort?: string) =>
  !!m && (cohort && missionMonthly(cohort) ? m.intro_cohort === cohort : !!m.intro_at);
export function missionCount(m: Mission | null | undefined, cohort?: string) {
  if (!m) return 0;
  return MISSION_STEPS.filter((k) => (k === "intro_at" ? introDone(m, cohort) : m[k])).length + (cohort && missionHasChat(cohort) && m.chat_cohort === cohort ? 1 : 0);
}

// 이 신청의 미션 기록. 이번 달 기록이 없으면 같은 학생의 가장 최근 기록을 이어받아요(지난달에 한 미션은 다시 안 해도 돼요).
export function missionFor(appId: string, missions: Mission[]) {
  return missions.find((m) => m.app_id === appId)
    ?? [...missions].sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0]
    ?? null;
}
