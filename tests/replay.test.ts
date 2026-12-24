// 지난달 다시보기 수강권 규칙 테스트 (SQL 140) — DB 없이 계산만
import { test } from "node:test";
import assert from "node:assert/strict";
import { canReplay, defaultUntil, grantCohorts, replayEligible, teaserCohort, tookCourses, type ReplayApp, type ReplayPass } from "@/lib/replay";
import { sameStudent } from "@/lib/replayStudents";

const app = (o: Partial<ReplayApp>): ReplayApp => ({ id: "a", cohort: "2026-12", course: "start", track: "all", status: "paid", ...o });
const pass = (o: Partial<ReplayPass>): ReplayPass => ({ id: "p", app_id: "a", cohort: "2026-12", course: "start", until: "2027-01-28", created_at: "", ...o });
const lec = (o: object = {}) => ({ cohort: "2026-12", course: "start" as const, part: "rc" as const, ...o });

test("대상: 주 4일 완강 · 주 2일은 두 달 · 단과와 미납은 아님", () => {
  assert.equal(replayEligible(app({}), []).ok, true);
  assert.equal(replayEligible(app({ course: "intensive" }), []).ok, true);
  assert.equal(replayEligible(app({ track: "rc" }), []).ok, false);
  assert.equal(replayEligible(app({ status: "pending" }), []).ok, false);
  const alt = app({ track: "alt_tt" });
  assert.equal(replayEligible(alt, []).ok, false);
  assert.equal(replayEligible(alt, [app({ id: "b", cohort: "2026-11", track: "alt_mw" })]).ok, true);
  assert.equal(replayEligible(alt, [app({ id: "b", cohort: "2026-11", track: "alt_mw", status: "refunded" })]).ok, false); // 환불한 달은 안 세요
  assert.equal(replayEligible(alt, [app({ id: "b", cohort: "2026-10", track: "alt_mw" })]).ok, false); // 바로 앞 달이어야 해요
  assert.equal(replayEligible(alt, [app({ id: "b", cohort: "2026-11", track: "alt_mw", course: "solve" })]).ok, false); // 같은 반이어야 해요
});

test("수강권: 그 달 · 그 반 강의만 · 끝나는 날까지 · 12/25부터 1월 종강일까지 끊기지 않아요", () => {
  const p = pass({});
  for (const day of ["2026-12-24", "2026-12-25", "2027-01-03", "2027-01-04", "2027-01-28"]) assert.equal(canReplay([p], [app({})], lec(), day), true, day);
  assert.equal(canReplay([p], [app({})], lec(), "2027-01-29"), false); // 끝나는 날 다음 날
  assert.equal(canReplay([p], [app({})], lec({ course: "solve" }), "2027-01-10"), false); // 다른 반
  assert.equal(canReplay([p], [app({})], lec({ cohort: "2027-01" }), "2027-01-10"), false); // 이번 달 강의는 수강권으로 안 열려요
  assert.equal(canReplay([p], [app({ status: "refunded" })], lec(), "2027-01-10"), false); // 환불하면 닫혀요
  assert.equal(canReplay([p], [app({ id: "other" })], lec(), "2027-01-10"), false); // 남의 수강권
  assert.equal(canReplay([], [app({})], lec(), "2027-01-10"), false);
  assert.equal(canReplay([p], [app({})], null, "2027-01-10"), false);
});

test("속성반은 시작반 · 문풀반 수강권을 따로, 단과에 예외로 넣으면 그 과목만", () => {
  const a = app({ course: "intensive" });
  assert.deepEqual(tookCourses(a), ["start", "solve"]);
  assert.equal(canReplay([pass({})], [a], lec({ course: "solve" }), "2027-01-10"), false);
  assert.equal(canReplay([pass({}), pass({ id: "q", course: "solve" })], [a], lec({ course: "solve" }), "2027-01-10"), true);
  const rc = app({ track: "rc" });
  assert.equal(canReplay([pass({})], [rc], lec(), "2027-01-10"), true);
  assert.equal(canReplay([pass({})], [rc], lec({ part: "lc" }), "2027-01-10"), false);
});

test("구매 안내: 지난달 수강생인데 수강권이 없을 때만 (12월 강의부터)", () => {
  const dec = app({}), jan = app({ id: "j", cohort: "2027-01", course: "solve" });
  assert.equal(teaserCohort([dec, jan], [], "2027-01", "2027-01-05"), "2026-12"); // 이어 듣는 학생(시작반 → 문풀반)
  assert.equal(teaserCohort([dec], [], "2027-01", "2026-12-25"), "2026-12"); // 이어 듣지 않는 지난달 수강생
  assert.equal(teaserCohort([jan], [], "2027-01", "2027-01-05"), null); // 신규생
  assert.equal(teaserCohort([dec, jan], [pass({})], "2027-01", "2027-01-05"), null); // 수강권 있음
  assert.equal(teaserCohort([dec, jan], [pass({ until: "2027-01-04" })], "2027-01", "2027-01-05"), "2026-12"); // 끝난 수강권
  assert.equal(teaserCohort([app({ cohort: "2026-11" }), dec], [], "2026-12", "2026-12-24"), null); // 11월 강의는 운영 전
  assert.equal(teaserCohort([app({ status: "refunded" })], [], "2027-01", "2027-01-05"), null);
});

test("관리 화면: 넣을 달 · 끝나는 날 기본값 · 같은 학생 찾기", () => {
  assert.deepEqual(grantCohorts("2026-12", false), []); // 12월 수업 중 → 11월은 운영 전
  assert.deepEqual(grantCohorts("2026-12", true), ["2026-12"]); // 12월 종강일부터
  assert.deepEqual(grantCohorts("2027-01", false), ["2026-12"]);
  assert.deepEqual(grantCohorts("2027-01", true), ["2027-01", "2026-12"]);
  assert.equal(defaultUntil(["2027-01-28", "", "2027-01-27"]), "2027-01-28");
  assert.equal(defaultUntil([]), "");
  assert.equal(sameStudent({ id: "1", name: "김하늘", student_no: "111111" }, { id: "2", name: "김 하늘", student_no: "111111" }), true);
  assert.equal(sameStudent({ id: "1", name: "김하늘", student_no: "111111" }, { id: "2", name: "김하늘", student_no: "222222" }), false); // 동명이인
  assert.equal(sameStudent({ id: "1", name: "김하늘", account_id: "x" }, { id: "2", name: "다른이름", account_id: "x" }), true);
  assert.equal(sameStudent({ id: "1", name: "김하늘" }, { id: "2", name: "김하늘", student_no: "222222" }), true); // 번호가 없던 예전 신청은 이름으로
  assert.equal(sameStudent({ id: "1", name: "김하늘" }, { id: "1", name: "김하늘" }), false);
});
