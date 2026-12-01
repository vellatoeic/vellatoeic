// 관리 '오늘 한눈에': 오늘 결석 · 다음 수업에서 챙길 학생 · 가져갈 교재 (2026-12-01)
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildTodayBoard, type BoardStudent } from "@/lib/todayBoard";

const ALL = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"];
const MW = ["2026-12-01", "2026-12-03"];
const s = (id: string, over: Partial<BoardStudent> = {}): BoardStudent => ({ id, name: id, course: "start", track: "all", slot: "am", kind: "onsite", status: "paid", books: ["concept", "start_rc", "lc1"], days: ALL, ...over });

test("오늘 결석 · 다음 수업 챙길 학생 · 가져갈 교재", () => {
  const students = [
    s("왔음"),
    s("결석"),
    s("저녁결석", { slot: "pm", course: "solve", books: ["solve_rc1", "lc1"] }),
    s("격일결석", { track: "alt_mw", days: MW }), // 내일(12/2)은 수업이 없어 '챙길 학생'에는 안 나와요
    s("내일첫수업", { days: ALL.slice(1) }), // 중간 등록: 12/2가 첫 수업 → 교재 3권
    s("내일첫수업불라방", { kind: "online", days: ALL.slice(1) }), // 불라방은 택배·데스크라 교재 합계에서 빠져요
    s("받은학생", { status: "shipped", days: ALL.slice(1) }),
    s("미납", { status: "pending" }),
  ];
  const b = buildTodayBoard(students, new Set(["왔음"]), "2026-12-01");
  assert.equal(b.hasClassToday, true);
  assert.equal(b.next, "2026-12-02");
  const am = b.todayBySlot.find((x) => x.slot === "am")!;
  assert.deepEqual(am.absent.map((x) => x.id).sort(), ["격일결석", "결석"]); // 미납 학생은 출석 집계에 없어요
  assert.equal(am.total, 3);
  assert.deepEqual(b.todayBySlot.find((x) => x.slot === "pm")!.absent.map((x) => x.id), ["저녁결석"]);
  assert.deepEqual(b.care.absentToday.map((x) => x.id).sort(), ["결석", "저녁결석"]);
  assert.deepEqual(b.care.firstDay.map((x) => x.id).sort(), ["내일첫수업", "내일첫수업불라방", "받은학생"]);
  assert.deepEqual(b.care.unpaid.map((x) => x.id), ["미납"]);
  assert.deepEqual(b.bookTotal, { concept: 1, start_rc: 1, lc1: 1 }); // 현장 · 아직 안 받은 첫 수업 학생만
  assert.equal(b.books.length, 1);
  assert.equal(b.books[0].students, 1);
});

test("수업이 없는 날 · 마지막 수업 뒤", () => {
  const b = buildTodayBoard([s("a")], new Set(), "2026-12-05");
  assert.equal(b.hasClassToday, false);
  assert.equal(b.next, null);
  assert.equal(b.todayBySlot.length, 0);
  assert.deepEqual(b.bookTotal, {});
});
