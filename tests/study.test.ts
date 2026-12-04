import { test } from "node:test";
import assert from "node:assert/strict";
import { studyEligible, stuckNumbers, stuckTally } from "@/lib/study";

test("스터디 인증 대상: 문풀반 RC를 듣는 학생만 (LC 단과 · 시작반 제외)", () => {
  assert.equal(studyEligible({ course: "solve", track: "all" }), true);
  assert.equal(studyEligible({ course: "solve", track: "alt_mw" }), true);
  assert.equal(studyEligible({ course: "solve", track: "rc" }), true);
  assert.equal(studyEligible({ course: "intensive", track: "all" }), true);
  assert.equal(studyEligible({ course: "solve", track: "lc" }), false);
  assert.equal(studyEligible({ course: "start", track: "all" }), false);
});

test("막힌 문제 번호: 글에서 번호를 뽑고 번호별 인원을 세요", () => {
  assert.deepEqual(stuckNumbers("105, 112번 · 118~120"), [105, 112, 118, 119, 120]);
  assert.deepEqual(stuckNumbers("없어요"), []);
  assert.deepEqual(stuckTally(["105, 112", "112", "112 130"]), [{ no: 112, count: 3 }, { no: 105, count: 1 }, { no: 130, count: 1 }]);
});
