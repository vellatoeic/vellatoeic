// 방학 시간표(1~2월 3타임): 시간대 · 수강증 반 · 라이브 · 수업 링크 판 · 첫 화면 카드
import { test } from "node:test";
import assert from "node:assert/strict";
import { cohortSlots, isVacation, slotLabel, slotsFor, timeRange } from "@/lib/config";
import { sectionsFor, timeBlockOf } from "@/lib/receipt/classes";
import { classTimes, liveState } from "@/lib/live";
import { boardRows, liveRowId, defaultTitle, targetsOf } from "@/lib/lectureBoard";
import { courseCards } from "@/lib/homeCourses";

test("방학 달은 2027-01·02만 (12월·3월은 평달)", () => {
  assert.equal(isVacation("2027-01"), true);
  assert.equal(isVacation("2027-02"), true);
  assert.equal(isVacation("2026-12"), false);
  assert.equal(isVacation("2027-03"), false);
  assert.equal(isVacation(null), false);
  assert.deepEqual(cohortSlots("2026-12"), ["am", "pm"]);
  assert.deepEqual(cohortSlots("2027-01"), ["am", "af", "pm"]);
});

test("고를 수 있는 시간대: 시작반 오전·오후·저녁, 문풀반·속성반 오전·오후", () => {
  assert.deepEqual(slotsFor("2027-01", { course: "start", track: "all" }), ["am", "af", "pm"]);
  assert.deepEqual(slotsFor("2027-01", { course: "start", track: "alt_tt" }), ["am", "af", "pm"]);
  assert.deepEqual(slotsFor("2027-01", { course: "start", track: "lc" }), ["am", "af", "pm"]);
  assert.deepEqual(slotsFor("2027-01", { course: "solve", track: "all" }), ["am", "af"]);
  assert.deepEqual(slotsFor("2027-01", { course: "solve", track: "rc" }), ["am", "af"]);
  assert.deepEqual(slotsFor("2027-01", { course: "intensive", track: "all" }), ["am", "af"]);
  assert.deepEqual(slotsFor("2026-12", { course: "solve", track: "all" }), ["am", "pm"]);
  assert.deepEqual(slotsFor(undefined, { course: "start", track: "rc" }), ["am", "pm"]);
});

test("1월 수업 시간 (YBM 시간표 그대로)", () => {
  const t = (course: "start" | "solve" | "intensive", track: "all" | "rc" | "lc" | "alt_mw", slot: "am" | "af" | "pm") => timeRange({ cohort: "2027-01", course, track }, slot);
  assert.equal(t("start", "all", "am"), "10:00~12:10");
  assert.equal(t("start", "all", "af"), "14:00~16:10");
  assert.equal(t("start", "alt_mw", "pm"), "18:30~20:40");
  assert.equal(t("start", "rc", "af"), "14:00~15:00");
  assert.equal(t("start", "rc", "pm"), "18:30~19:30");
  assert.equal(t("start", "lc", "pm"), "19:40~20:40");
  assert.equal(t("solve", "all", "am"), "11:10~13:20");
  assert.equal(t("solve", "all", "af"), "15:10~17:20");
  assert.equal(t("solve", "all", "pm"), "");
  assert.equal(t("solve", "rc", "af"), "16:20~17:20");
  assert.equal(t("solve", "lc", "af"), "15:10~16:10");
  assert.equal(t("intensive", "all", "am"), "10:00~13:20");
  assert.equal(t("intensive", "all", "af"), "14:00~17:20");
  assert.equal(slotLabel({ cohort: "2027-01", course: "start", track: "all" }, "af"), "오후반 14:00~16:10");
  // 12월은 그대로
  assert.equal(slotLabel({ cohort: "2026-12", course: "start", track: "all" }, "pm"), "저녁반 19:10~21:20");
  assert.equal(slotLabel({ course: "solve", track: "rc" }, "pm"), "저녁반 18:00~19:00");
});

test("수강증 반 목록: 1월은 그 달 시간으로, 없는 시간대 반은 없음", () => {
  const jan = sectionsFor(["2027-01"]);
  const of = (id: string) => jan.find((s) => s.id === id);
  assert.equal(of("2027-01|start|all|af")?.timeBlock, "14:00~16:10");
  assert.equal(of("2027-01|start|all|pm")?.timeBlock, "18:30~20:40");
  assert.equal(of("2027-01|solve|all|af")?.timeBlock, "15:10~17:20");
  assert.equal(of("2027-01|solve|all|pm"), undefined);
  assert.equal(of("2027-01|intensive|all|pm"), undefined);
  assert.equal(timeBlockOf({ cohort: "2027-01", course: "solve", track: "rc" }, "am"), "12:20~13:20");
  // 같은 달 · 같은 레벨 · 같은 과정 · 같은 요일에 시간이 겹치는 반이 없어야 수강증이 반 하나로 맞춰져요
  const keys = jan.map((s) => `${s.program}|${s.level}|${s.kind}|${s.track}|${s.timeBlock}`);
  assert.equal(new Set(keys).size, keys.length);
  const dec = sectionsFor(["2026-12"]);
  assert.equal(dec.some((s) => s.id.endsWith("|af")), false);
  assert.equal(dec.find((s) => s.id === "2026-12|start|all|pm")?.timeBlock, "19:10~21:20");
});

test("라이브 버튼: 1월 오후반 13:50부터, 저녁 시작반 18:20부터", () => {
  const days = ["2027-01-04", "2027-01-05"];
  const at = (hm: string) => Date.parse(`2027-01-04T${hm}:00+09:00`);
  const af = { cohort: "2027-01", course: "start" as const, track: "all" as const, slot: "af" as const };
  assert.equal(liveState(af, days, at("13:49")).open, false);
  assert.equal(liveState(af, days, at("13:50")).open, true);
  assert.equal(liveState(af, days, at("16:10")).open, true);
  assert.equal(liveState(af, days, at("16:11")).open, false);
  assert.equal(liveState({ ...af, slot: "pm" }, days, at("18:20")).open, true);
  assert.equal(liveState({ ...af, course: "solve" }, days, at("15:00")).open, true);
  assert.deepEqual(classTimes({ cohort: "2027-01", course: "intensive", track: "all", slot: null }).map((x) => `${x.slot} ${x.from}`), ["am 10:00", "af 14:00"]);
  // 평달은 그대로
  assert.equal(liveState({ cohort: "2026-12", course: "start", track: "all", slot: "pm" }, ["2026-12-14"], Date.parse("2026-12-14T19:00:00+09:00")).open, true);
});

test("수업 링크 판: 1월은 8칸, 저녁 LC는 시작반에만", () => {
  const rows = boardRows("2027-01");
  assert.deepEqual(rows.map((r) => `${r.slot} ${r.from} ${r.label}`), [
    "am 10:00 시작반 RC", "am 11:10 LC 공통", "am 12:20 문풀반 RC",
    "af 14:00 시작반 RC", "af 15:10 LC 공통", "af 16:20 문풀반 RC",
    "pm 18:30 시작반 RC", "pm 19:40 시작반 LC",
  ]);
  assert.equal(new Set(rows.map((r) => r.id)).size, rows.length);
  const row = (id: string) => rows.find((r) => r.id === id)!;
  assert.deepEqual(targetsOf(row("af-lc")).map((t) => `${t.course} ${t.slot}`), ["start af", "solve af"]);
  assert.deepEqual(targetsOf(row("pm-lc")), [{ course: "start", part: "lc", slot: "pm" }]);
  assert.equal(defaultTitle(row("af-start-rc"), "2027-01-04", 1), "1회 · 1/4(월) 시작반 RC · 오후반");
  assert.equal(liveRowId("15:05", rows), "af-lc");
  assert.equal(liveRowId("18:25", rows), "pm-start-rc");
  assert.equal(liveRowId("21:00", rows), null);
  assert.equal(boardRows("2026-12").length, 6);
});

test("첫 화면 강좌 카드: 1월은 시간대 3개(문풀반·속성반은 2개)", () => {
  const jan = courseCards("2027-01");
  const find = (kind: string, level: string, days: string) => jan.find((c) => c.kind === kind && c.level === level && c.days === days)!;
  assert.deepEqual(find("종합반", "650+", "월~목").times.map((t) => `${t.name} ${t.time}`), ["오전 10:00~12:10", "오후 14:00~16:10", "저녁 18:30~20:40"]);
  assert.deepEqual(find("종합반", "750+", "월~목").times.map((t) => `${t.name} ${t.time}`), ["오전 11:10~13:20", "오후 15:10~17:20"]);
  assert.deepEqual(find("종합반", "실전속성", "월~목").times.map((t) => t.time), ["10:00~13:20", "14:00~17:20"]);
  assert.deepEqual(courseCards("2026-12").find((c) => c.kind === "종합반" && c.level === "650+")!.times.map((t) => `${t.name} ${t.time}`), ["오전 10:00~12:10", "저녁 19:10~21:20"]);
});
