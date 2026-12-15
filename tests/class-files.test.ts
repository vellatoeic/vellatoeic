// 자료실 자료 (SQL 109): 그 달 실제 수강생만 봐요
import { test } from "node:test";
import assert from "node:assert/strict";
import { canSeeFile, fileFor } from "@/lib/classFiles";

const win = new Map([["2026-12", { openAt: "2026-12-01T09:00:00+09:00", until: "2027-01-03" }], ["2027-01", { openAt: "2027-01-04T09:00:00+09:00", until: "2027-01-31" }]]);
const at = (d: string, h = 12) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const app = (cohort: string, course: string, status = "paid") => ({ cohort, course, status });
const all = { cohort: "2026-12", course: null };

test("납부 완료한 그 달 수강생만, 강의실이 열려 있는 동안", () => {
  assert.equal(canSeeFile([app("2026-12", "start")], all, win, "2026-12-16", at("2026-12-16")), true);
  assert.equal(canSeeFile([app("2026-12", "start", "pending")], all, win, "2026-12-16", at("2026-12-16")), false);
  assert.equal(canSeeFile([app("2026-12", "start", "refunded")], all, win, "2026-12-16", at("2026-12-16")), false);
  assert.equal(canSeeFile([], all, win, "2026-12-16", at("2026-12-16")), false);
});

test("졸업생(열람 마감 뒤)과 개강 전 예비수강생은 못 봐요", () => {
  assert.equal(canSeeFile([app("2026-12", "start")], all, win, "2027-01-03", at("2027-01-03")), true);
  assert.equal(canSeeFile([app("2026-12", "start")], all, win, "2027-01-04", at("2027-01-04")), false);
  const jan = { cohort: "2027-01", course: null };
  assert.equal(canSeeFile([app("2027-01", "solve")], jan, win, "2026-12-20", at("2026-12-20")), false);
  assert.equal(canSeeFile([app("2027-01", "solve")], jan, win, "2027-01-04", at("2027-01-04", 8)), false);
  assert.equal(canSeeFile([app("2027-01", "solve")], jan, win, "2027-01-04", at("2027-01-04", 9)), true);
  // 12월 학생은 1월 자료를 못 봐요
  assert.equal(canSeeFile([app("2026-12", "solve")], jan, win, "2027-01-02", at("2027-01-02")), false);
});

test("반 자료: 같은 반만, 속성반은 두 반 모두", () => {
  const start = { cohort: "2026-12", course: "start" };
  assert.equal(fileFor(app("2026-12", "start"), start), true);
  assert.equal(fileFor(app("2026-12", "solve"), start), false);
  assert.equal(fileFor(app("2026-12", "intensive"), start), true);
  assert.equal(fileFor(app("2026-12", "solve"), all), true);
});
