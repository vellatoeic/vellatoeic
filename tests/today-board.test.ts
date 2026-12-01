// 관리 '오늘 한눈에' (2026-12-02): 교재를 아직 못 받은 현장 학생 · 계속 결석 · 오늘 출석(시작된 시간대만)
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildTodayBoard, type BoardStudent } from "@/lib/todayBoard";

const ALL = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"];
const TT = ["2026-12-02", "2026-12-04"]; // 화목반: 12월 첫 주는 수·금 = 2회차(DAY 2)부터
const s = (id: string, over: Partial<BoardStudent> = {}): BoardStudent => ({ id, name: id, course: "start", track: "all", slot: "am", kind: "onsite", status: "paid", books: ["concept", "start_rc", "lc1"], days: ALL, ...over });
const att = (rows: Record<string, string[]>) => new Map(Object.entries(rows).map(([k, v]) => [k, new Set(v)]));

test("수업 전(자정)에는 아무도 '안 옴'으로 세지 않고, 교재 줄 학생만 골라요", () => {
  const students = [
    s("어제왔음"),
    s("어제결석"), // 12/1 결석 → 아직 교재를 못 받음
    s("격일화목", { track: "alt_tt", days: TT }), // 오늘(12/2)이 첫 수업
    s("중간등록", { days: ALL.slice(2) }), // 12/3이 첫 수업
    s("불라방", { kind: "online" }), // 불라방은 택배·데스크라 빠져요
    s("받음표시", { status: "shipped" }), // 현장 명단에서 수령 완료로 바꾼 학생
    s("미납", { status: "pending" }),
  ];
  const b = buildTodayBoard(students, att({ 어제왔음: ["2026-12-01"] }), "2026-12-02");
  assert.equal(b.todayBySlot.every((x) => !x.started && x.absent.length === 0), true); // 오늘은 아직 아무도 출석 전
  assert.deepEqual(b.give.map((g) => [g.s.id, g.when, g.reason]), [
    ["격일화목", "today", "12/2 첫 수업 (격일반)"],
    ["어제결석", "today", "결석 1회 · 아직 못 받음"],
    ["중간등록", "next", "12/3 첫 수업"],
  ]);
  assert.deepEqual(b.booksToday, [{ slot: "am", students: 2, counts: { concept: 2, start_rc: 2, lc1: 2 } }]);
  assert.deepEqual(b.booksNext, [{ slot: "am", students: 1, counts: { concept: 1, start_rc: 1, lc1: 1 } }]);
  assert.deepEqual(b.unpaid.map((x) => x.id), ["미납"]);
  assert.equal(b.streak.length, 0);
});

test("수업이 시작되면(한 명이라도 출석) 그 시간대만 안 온 학생을 세요 · 한 번 나오면 교재 목록에서 빠져요", () => {
  const students = [s("a"), s("b"), s("저녁", { slot: "pm" })];
  const b = buildTodayBoard(students, att({ a: ["2026-12-02"] }), "2026-12-02");
  const am = b.todayBySlot.find((x) => x.slot === "am")!;
  assert.equal(am.started, true);
  assert.deepEqual(am.absent.map((x) => x.id), ["b"]);
  assert.equal(b.todayBySlot.find((x) => x.slot === "pm")!.started, false); // 저녁반은 아직 수업 전
  assert.deepEqual(b.give.map((g) => g.s.id).sort(), ["b", "저녁"]);
  assert.equal(b.give.find((g) => g.s.id === "b")!.reason, "결석 2회 · 아직 못 받음"); // 12/1 + 오늘(시작된 시간대)
});

test("계속 결석: 나온 적 있는 학생이 최근 2번 연달아 빠지면", () => {
  const b = buildTodayBoard([s("연속"), s("한번만")], att({ 연속: ["2026-12-01"], 한번만: ["2026-12-01", "2026-12-02"] }), "2026-12-04");
  assert.deepEqual(b.streak.map((x) => [x.s.id, x.n]), [["연속", 2], ["한번만", 1]].filter(([, n]) => (n as number) >= 2));
  assert.equal(b.give.length, 0);
});

test("수업이 없는 날", () => {
  const b = buildTodayBoard([s("a")], att({ a: ["2026-12-01"] }), "2026-12-05");
  assert.equal(b.hasClassToday, false);
  assert.equal(b.next, null);
});

test("수업 요약: 가장 최근 수업의 결석 · 기한이 지난 가장 최근 숙제 미제출", () => {
  const students = [s("개근"), s("어제결석"), s("숙제안냄"), s("미납", { status: "pending" })];
  const hw = att({ 개근: ["2026-12-01", "2026-12-02"], 어제결석: ["2026-12-01", "2026-12-02"] });
  // 12/3 아침(수업 전): 가장 최근 수업 = 12/2, 기한이 지난 가장 최근 숙제 = 12/1 숙제(12/2까지)
  const b = buildTodayBoard(students, att({ 개근: ["2026-12-01", "2026-12-02"], 어제결석: ["2026-12-01"], 숙제안냄: ["2026-12-01", "2026-12-02"] }), "2026-12-03", hw);
  assert.equal(b.recap.day, "2026-12-02");
  assert.deepEqual(b.recap.absent.map((x) => x.id), ["어제결석"]);
  assert.deepEqual(b.recap.hwMissing.map((x) => [x.s.id, x.day]), [["숙제안냄", "2026-12-01"]]);
});
