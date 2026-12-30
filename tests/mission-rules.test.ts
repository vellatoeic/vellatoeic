// 첫 수업 미션: 1월 수업부터 매달 새로 (DB 없이)
import { test } from "node:test";
import assert from "node:assert/strict";
import { introDone, missionCount, missionFor } from "@/lib/missionRules";
import { missionTotal } from "@/lib/config";
import type { Mission } from "@/lib/db";

const rec = (o: Partial<Mission>): Mission => ({ app_id: "a", prev_score: null, target_score: null, exam_month: null, affiliation: null, instagram: null, message: null, intro_at: null, cafe_at: null, blog_at: null, insta_at: null, updated_at: "2026-12-01T00:00:00Z", ...o });

test("12월까지는 예전 그대로: 소개는 한 번 하면 완료, 3개", () => {
  const m = rec({ intro_at: "2026-11-02T01:00:00Z", blog_at: "x", insta_at: "x" });
  assert.equal(introDone(m, "2026-12"), true);
  assert.equal(missionCount(m, "2026-12"), 3);
  assert.equal(missionTotal("2026-12"), 3);
});

test("1월 수업부터: 지난달 기록을 이어받으면 블로그·인스타만 완료, 소개와 단톡방은 그 달에 다시", () => {
  const dec = rec({ app_id: "dec", intro_at: "2026-12-01T01:00:00Z", blog_at: "x", insta_at: "x" });
  const mine = missionFor("jan", [dec]); // 1월 기록이 없으면 지난달 기록을 이어받아요
  assert.equal(introDone(mine, "2027-01"), false);
  assert.equal(missionCount(mine, "2027-01"), 2);
  assert.equal(missionTotal("2027-01"), 3);
  // 1월에 소개를 다시 저장하고 저장하면 3개 완료 (단톡방 미션은 뺐어요)
  const jan = rec({ ...dec, app_id: "jan", intro_cohort: "2027-01", chat_cohort: "2027-01", updated_at: "2027-01-04T01:00:00Z" });
  assert.equal(missionCount(missionFor("jan", [dec, jan]), "2027-01"), 3);
  // 2월에는 1월 기록을 이어받아 다시 2개부터
  assert.equal(missionCount(missionFor("feb", [dec, jan]), "2027-02"), 2);
});

test("1월 개강 전에 미리 한 소개(달 표시 없음)는 1월 완료로 치지 않아요", () => {
  const early = rec({ app_id: "jan", intro_at: "2026-12-14T01:00:00Z" });
  assert.equal(introDone(early, "2027-01"), false);
  assert.equal(missionCount(early, "2027-01"), 0);
});
