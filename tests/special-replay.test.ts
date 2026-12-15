// 특강 다시 보기 예외 (SQL 107): 마감일을 넣은 특강만 특강 뒤에도 신청자가 자료·녹화본을 봐요
import { test } from "node:test";
import assert from "node:assert/strict";
import { canSeeSpecialMaterials, replayOpen } from "@/lib/special";

const online = { mode: "online" as const, deposit: null };
const onsite = { mode: "onsite" as const, deposit: null };
const cancelled = { mode: "onsite" as const, deposit: "cancelled" as const };

test("마감일이 없는 특강은 예전 그대로 실시간으로만", () => {
  assert.equal(canSeeSpecialMaterials(online, "2026-12-18", "2026-12-17"), true);
  assert.equal(canSeeSpecialMaterials(onsite, "2026-12-18", "2026-12-17"), false);
  assert.equal(canSeeSpecialMaterials(onsite, "2026-12-18", "2026-12-18"), true);
  assert.equal(canSeeSpecialMaterials(online, "2026-12-18", "2026-12-19"), false);
  assert.equal(canSeeSpecialMaterials(onsite, "2026-12-18", "2026-12-19", null), false);
  assert.equal(replayOpen({ event_date: "2026-12-18", replay_until: null }, "2026-12-19"), false);
});

test("마감일이 있으면 그날까지 현장·불라방 신청자 모두, 취소된 신청과 마감 뒤는 안 돼요", () => {
  const until = "2027-01-03";
  assert.equal(canSeeSpecialMaterials(onsite, "2026-12-18", "2026-12-19", until), true);
  assert.equal(canSeeSpecialMaterials(online, "2026-12-18", "2027-01-03", until), true);
  assert.equal(canSeeSpecialMaterials(online, "2026-12-18", "2027-01-04", until), false);
  assert.equal(canSeeSpecialMaterials(cancelled, "2026-12-18", "2026-12-19", until), false);
  // 특강 전 규칙은 그대로 (현장은 당일부터)
  assert.equal(canSeeSpecialMaterials(onsite, "2026-12-18", "2026-12-17", until), false);
  assert.equal(replayOpen({ event_date: "2026-12-18", replay_until: until }, "2026-12-18"), false);
  assert.equal(replayOpen({ event_date: "2026-12-18", replay_until: until }, "2026-12-19"), true);
  assert.equal(replayOpen({ event_date: "2026-12-18", replay_until: until }, "2027-01-04"), false);
});
