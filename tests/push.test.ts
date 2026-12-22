// 알림 받을 학생 고르기 (2026-12-22 Vella: 전체 · 반 · 특정 학생 · 방송 시작은 그 수업 불라방 학생)
import { test } from "node:test";
import assert from "node:assert/strict";
import { audienceLabel, audienceNos, liveNos, safePushLink } from "@/lib/pushTargets";

const app = (no: string | null, course: string, slot: string, kind: string, status = "paid", track = "all", id = no ?? "x") =>
  ({ id, cohort: "2027-01", course, track, slot, kind, status, student_no: no, created_at: "2026-12-20T00:00:00Z" }) as never;
const APPS = [
  app("100001", "start", "am", "onsite"),
  app("100002", "start", "pm", "online"),
  app("100003", "solve", "am", "online"),
  app("100004", "intensive", "af", "online"),
  app("100005", "solve", "am", "online", "pending"), // 입금 대기
  app("100006", "start", "am", "online", "refunded"), // 환불
  app(null, "start", "am", "online"), // 개인번호 없음
  app("100003", "solve", "am", "online", "shipped", "all", "dup"), // 같은 학생의 다른 신청
];

test("전체: 납부 완료 학생만 · 한 학생은 한 번", () => {
  assert.deepEqual(audienceNos(APPS, { scope: "all" }).sort(), ["100001", "100002", "100003", "100004"]);
});
test("반 고르기: 고른 줄만 따지고 안 고른 줄은 모두", () => {
  assert.deepEqual(audienceNos(APPS, { scope: "class", courses: ["start"] }).sort(), ["100001", "100002"]);
  assert.deepEqual(audienceNos(APPS, { scope: "class", kinds: ["online"], slots: ["am"] }), ["100003"]);
  assert.deepEqual(audienceNos(APPS, { scope: "class", courses: ["solve", "intensive"], kinds: ["online"] }).sort(), ["100003", "100004"]);
  assert.equal(audienceLabel({ scope: "class", courses: ["solve"], kinds: ["online"] }), "문풀반 / 불라방");
});
test("학생 지정: 그 달 납부 완료 학생 번호만 (환불·입금 대기·없는 번호는 빠져요)", () => {
  assert.deepEqual(audienceNos(APPS, { scope: "students", nos: ["100002", "100005", "100006", "999999"] }), ["100002"]);
});
test("방송 시작 알림: 그 수업을 듣는 불라방 학생 · 자기 수강 시간만 · 현장 제외", () => {
  const lec = (course: string, part: string, slot: string) => ({ id: "", cohort: "2027-01", course, part, slot, title: "", youtube_id: "", created_at: "2027-01-05T01:00:00Z", class_day: "2027-01-05" }) as never;
  // 오전 LC 공통(시작반 + 문풀반): 문풀반 오전 불라방 O · 시작반 오전 현장 X · 시작반 저녁 불라방 X · 속성반 오후 X
  assert.deepEqual(liveNos(APPS, [lec("start", "lc", "am"), lec("solve", "lc", "am")]), ["100003"]);
  // 오후 시작반 RC: 속성반 오후 불라방 O
  assert.deepEqual(liveNos(APPS, [lec("start", "rc", "af")]), ["100004"]);
  // RC 단과 학생은 LC 방송 알림을 받지 않고, 격일반은 자기 수업일에만
  const single = [app("200001", "start", "pm", "online", "paid", "rc"), app("200002", "start", "pm", "online", "paid", "alt_mw", "alt1")];
  assert.deepEqual(liveNos(single, [lec("start", "lc", "pm")], { alt1: ["2027-01-06"] }), []);
  assert.deepEqual(liveNos(single, [lec("start", "rc", "pm")], { alt1: ["2027-01-05"] }).sort(), ["200001", "200002"]);
});
test("알림을 누르면 열 화면은 정해진 화면만", () => {
  assert.equal(safePushLink("/class"), "/class");
  assert.equal(safePushLink("https://evil.example"), "/");
  assert.equal(safePushLink(null), "/");
});
