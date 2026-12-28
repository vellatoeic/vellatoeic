// 첫날 못 오는 현장 학생의 데스크 미리 수령 (2026-12-28 Vella)
import { test } from "node:test";
import assert from "node:assert/strict";
import { canPickEarly, bookStatusLabel, isDeskPickup, pickupLabel, DESK, EARLY_PATH } from "../lib/config";
import { sampleApplication } from "../lib/previewApp";
import { deskSlots, deskOpenDays, deskTimeError } from "../lib/deskHours";
import { isSignupNext, safeNext } from "../lib/socialLogin";
import { buildTodayBoard, type BoardStudent } from "../lib/todayBoard";

test("데스크 수령 판단: 불라방 데스크 · 날짜 있는 현장만, 일반 현장·택배는 아님", () => {
  assert.equal(isDeskPickup({ kind: "online", pickup: "classroom", pickup_date: null }), true);
  assert.equal(isDeskPickup({ kind: "online", pickup: "delivery" }), false);
  assert.equal(isDeskPickup({ kind: "onsite", pickup: "classroom", pickup_date: null }), false);
  assert.equal(isDeskPickup({ kind: "onsite", pickup: "classroom", pickup_date: "2026-12-30" }), true);
});
test("화면 문구: 일반 현장은 첫날 지급 그대로, 미리 수령은 데스크", () => {
  assert.equal(DESK, "1층 데스크");
  assert.match(pickupLabel("onsite", "classroom"), /첫 수업 날/);
  assert.match(pickupLabel("onsite", "classroom", "2026-12-30"), /1층 데스크/);
  assert.equal(bookStatusLabel({ kind: "onsite", pickup: "classroom", status: "paid" }), "첫날 지급");
  assert.equal(bookStatusLabel({ kind: "onsite", pickup: "classroom", status: "paid", pickup_date: "2026-12-30" }), "수령 대기");
});
test("문자 링크: 로그인하고도 미리 받기 신청서로 돌아와요 (다른 값은 막음)", () => {
  assert.equal(safeNext(EARLY_PATH), EARLY_PATH);
  assert.equal(isSignupNext(EARLY_PATH), true);
  assert.equal(safeNext("/guide/online?early=1"), "/go");
  assert.equal(safeNext("/guide/onsite?early=1&x=//evil.com"), "/go");
});
test("오늘 한눈에: 데스크에서 받는 현장 학생은 교재 줄에서 빠져요", () => {
  const s = (id: string, desk: boolean): BoardStudent => ({ id, name: id, course: "start", track: "all", slot: "am", kind: "onsite", status: "paid", books: ["concept"], days: ["2027-01-04", "2027-01-05"], desk });
  const b = buildTodayBoard([s("a", false), s("b", true)], new Map(), "2027-01-04");
  assert.deepEqual(b.give.map((g) => g.s.id), ["a"]);
  assert.equal(b.todayBySlot[0].total, 2); // 출석은 그대로 둘 다
});
test("학생이 직접 고르기: 현장 · 날짜 없음 · 입금 대기/납부 완료만 (한 번)", () => {
  const a = { kind: "onsite", pickup: "classroom", status: "paid", pickup_date: null } as const;
  assert.equal(canPickEarly(a), true);
  assert.equal(canPickEarly({ ...a, status: "pending" }), true);
  assert.equal(canPickEarly({ ...a, pickup_date: "2026-12-30" }), false);
  assert.equal(canPickEarly({ ...a, status: "shipped" }), false);
  assert.equal(canPickEarly({ ...a, status: "cancelled" }), false);
  assert.equal(canPickEarly({ ...a, kind: "online" }), false);
});
test("데스크 운영시간: 평일 8:30~21:30 · 토 9~18시, 일요일·공휴일 제외", () => {
  const now = "2026-12-28T10:00";
  assert.deepEqual(deskOpenDays("2026-12-30", 4), ["2026-12-30", "2026-12-31", "2027-01-02", "2027-01-04"]); // 1/1 신정 · 일요일 빠짐, 1/2 토요일은 열어요
  assert.equal(deskSlots("2026-12-30")[0], "08:30"); assert.equal(deskSlots("2026-12-30").at(-1), "21:00");
  assert.equal(deskSlots("2027-01-02")[0], "09:00"); assert.equal(deskSlots("2027-01-02").at(-1), "17:30");
  assert.deepEqual(deskSlots("2027-01-03"), []); assert.deepEqual(deskSlots("2027-02-06"), []); // 일요일 · 설 연휴 토요일
  assert.ok(deskTimeError("2027-01-02", "08:30", now)); assert.ok(deskTimeError("2027-01-02", "18:00", now)); assert.ok(deskTimeError("2027-01-03", "15:00", now));
  assert.equal(deskTimeError("2026-12-30", "15:00", now), null);
  assert.ok(deskTimeError("2027-01-01", "15:00", now)); assert.equal(deskTimeError("2027-01-02", "15:00", now), null);
  assert.ok(deskTimeError("2026-12-30", "08:00", now)); assert.ok(deskTimeError("2026-12-30", "21:30", now));
  assert.ok(deskTimeError("2026-12-28", "09:00", now)); // 오늘 이미 지난 시간
});
test("관리자 미리보기 예시 신청: 고른 값 그대로, 이상한 값은 기본값", () => {
  const a = sampleApplication({ course: "solve", track: "all", d: "2027-01-02", t: "10:00" }, "2027-01", "2027-01-04");
  assert.equal(isDeskPickup(a), true); assert.equal(a.pickup_time, "10:00"); assert.equal(a.amount, 20000); assert.equal(a.status, "pending"); assert.equal(a.name, "홍길동");
  const b = sampleApplication({ course: "x", track: "y", slot: "z", d: "2027-01-03", t: "99", st: "refunded" }, "2027-01", null);
  assert.equal(b.course, "start"); assert.equal(b.status, "pending"); assert.notEqual(b.pickup_date, "2027-01-03");
  assert.equal(isDeskPickup(sampleApplication({ desk: "0" }, "2027-01", null)), false);
});
