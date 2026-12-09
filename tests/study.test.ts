import { test } from "node:test";
import assert from "node:assert/strict";
import { selfStudyDefault, studyEligible, stuckNumbers, stuckTally } from "@/lib/study";

test("셀프 스터디 기본값: 불라방 · 오전 속성반은 셀프, 현장 문풀반 · 저녁 속성반은 조 스터디", () => {
  assert.equal(selfStudyDefault({ course: "solve", kind: "online", slot: "am" }), true);
  assert.equal(selfStudyDefault({ course: "intensive", kind: "onsite", slot: "am" }), true);
  assert.equal(selfStudyDefault({ course: "intensive", kind: "onsite", slot: "pm" }), false);
  assert.equal(selfStudyDefault({ course: "solve", kind: "onsite", slot: "am" }), false);
});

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
  assert.deepEqual(stuckTally(["105, 112", "112", "112 130"]), [{ no: 105, count: 1 }, { no: 112, count: 3 }, { no: 130, count: 1 }]);
});
