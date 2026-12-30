// 교차수강 신청 (SQL 110): 방학 달 현장 학생 · 하루씩 · 전날까지 · 자리 있으면 확정
import { test } from "node:test";
import assert from "node:assert/strict";
import { dayRanges } from "@/lib/dayRanges";
import { liveState } from "@/lib/live";
import { liveNos } from "@/lib/pushTargets";
import { crossAllowed, crossDays, slotOpen, noShows, checkCross, crossEligible, crossSlots, hasSeat, rowsFor, seated, type CrossApp, type CrossMove } from "@/lib/cross";

const app = (id: string, o: Partial<CrossApp> = {}): CrossApp => ({ id, cohort: "2027-01", kind: "onsite", course: "start", track: "all", slot: "am", status: "paid", ...o });
const all = () => undefined; // 수업일을 모르면 매일 오는 것으로 세요

test("대상: 2027년 1월부터 매달 · 현장 · 납부 완료만", () => {
  assert.equal(crossEligible(app("a", { cohort: "2027-03" })), true);
  assert.deepEqual(crossSlots(app("a", { cohort: "2027-03", course: "solve" })), ["pm"]); // 평달은 저녁에도 문풀반이 있어요
  assert.equal(crossEligible(app("a")), true);
  assert.equal(crossEligible(app("a", { cohort: "2026-12" })), false);
  assert.equal(crossEligible(app("a", { kind: "online" })), false);
  assert.equal(crossEligible(app("a", { status: "pending" })), false);
  assert.equal(crossEligible(app("a", { status: "refunded" })), false);
});

test("옮길 수 있는 시간대: 시작반은 오후·저녁, 문풀반·속성반은 저녁 수업이 없어 오후만", () => {
  assert.deepEqual(crossSlots(app("a")), ["af", "pm"]);
  assert.deepEqual(crossSlots(app("a", { course: "solve" })), ["af"]);
  assert.deepEqual(crossSlots(app("a", { course: "intensive" })), ["af"]);
  assert.deepEqual(crossSlots(app("a", { slot: "pm" })), ["am", "af"]);
});

test("듣는 칸: 종합 RC+LC · 단과는 그 과목 · 속성반 세 칸", () => {
  assert.deepEqual(rowsFor(app("a"), "af").map((r) => r.id), ["af-start-rc", "af-lc"]);
  assert.deepEqual(rowsFor(app("a", { track: "lc" }), "af").map((r) => r.id), ["af-lc"]);
  assert.deepEqual(rowsFor(app("a", { course: "solve", track: "rc" }), "af").map((r) => r.id), ["af-solve-rc"]);
  assert.equal(rowsFor(app("a", { course: "intensive" }), "am").length, 3);
});

test("앉는 인원: 옮겨 간 학생은 빼고 옮겨 온 학생은 더해요 · 격일반은 자기 수업일만", () => {
  const apps = [app("a"), app("b"), app("c", { slot: "af" }), app("s", { course: "solve" }), app("alt", { track: "alt_mw" }), app("on", { kind: "online" })];
  const days = (a: CrossApp) => (a.id === "alt" ? new Set(["2027-01-04"]) : undefined);
  const none = seated("2027-01-05", "2027-01", apps, days, []);
  assert.equal(none.get("am-start-rc"), 2); // a, b (격일반은 이날 수업 없음 · 불라방 제외)
  assert.equal(none.get("am-lc"), 3); // a, b, s
  assert.equal(none.get("af-start-rc"), 1);
  const moves: CrossMove[] = [{ app_id: "a", day: "2027-01-05", slot: "af" }];
  const moved = seated("2027-01-05", "2027-01", apps, days, moves);
  assert.equal(moved.get("am-start-rc"), 1);
  assert.equal(moved.get("af-start-rc"), 2);
  assert.equal(moved.get("af-lc"), 2);
  assert.equal(seated("2027-01-04", "2027-01", apps, days, []).get("am-start-rc"), 3); // 격일반 수업일
});

test("자리: 듣는 칸 모두에 한 자리씩 있어야 해요", () => {
  const apps = [app("me"), app("x", { slot: "af" }), app("y", { slot: "af" }), app("z", { slot: "af", course: "solve" })];
  assert.equal(hasSeat(apps[0], "2027-01-05", "af", apps, all, [], 4), true); // RC 2명 · LC 3명 → 둘 다 자리 있음
  assert.equal(hasSeat(apps[0], "2027-01-05", "af", apps, all, [], 3), false); // LC 칸(x, y, z)이 다 참
  assert.equal(hasSeat(apps[0], "2027-01-05", "pm", apps, all, [], 1), true); // 저녁은 비어 있음
  // LC 칸은 문풀반 학생도 앉아서 먼저 차요: 정원 3 · LC에 x, y, z 3명 → 자리 없음
  const lcOnly = app("lc", { track: "lc" });
  assert.equal(hasSeat(lcOnly, "2027-01-05", "af", [...apps, lcOnly], all, [], 3), false);
  // 이미 그 시간대로 신청한 학생이 다시 눌러도 자리를 두 번 세지 않아요
  const mine: CrossMove[] = [{ app_id: "me", day: "2027-01-05", slot: "af" }];
  assert.equal(hasSeat(apps[0], "2027-01-05", "af", apps, all, mine, 4), true);
  // 다른 학생이 빠져나가면 자리가 생겨요
  assert.equal(hasSeat(apps[0], "2027-01-05", "af", apps, all, [{ app_id: "x", day: "2027-01-05", slot: "am" }], 3), true);
});

test("신청 확인: 내 수업일 · 전날까지 · 내 반 수업이 있는 시간대", () => {
  const days = ["2027-01-04", "2027-01-05", "2027-01-06"];
  assert.equal(checkCross(app("a"), "2027-01-05", "af", days, "2027-01-04").ok, true);
  assert.equal(checkCross(app("a"), "2027-01-05", "af", days, "2027-01-05").ok, false); // 당일은 안 돼요
  assert.equal(checkCross(app("a"), "2027-01-09", "af", days, "2027-01-04").ok, false);
  assert.equal(checkCross(app("a"), "2027-01-05", "am", days, "2027-01-04").ok, false); // 원래 시간대
  assert.equal(checkCross(app("a", { course: "solve" }), "2027-01-05", "pm", days, "2027-01-04").ok, false);
  assert.equal(checkCross(app("a", { kind: "online" }), "2027-01-05", "af", days, "2027-01-04").ok, true); // 불라방도 신청해요 (2026-12-30)
  assert.equal(checkCross(undefined, "2027-01-05", "af", days, "2027-01-04").ok, false);
});

test("날짜 묶어 쓰기: 연달아 있는 날은 ~로", () => {
  assert.equal(dayRanges(["2027-01-07", "2027-01-04", "2027-01-05", "2027-01-06"]), "1/4~1/7");
  assert.equal(dayRanges(["2027-01-04", "2027-01-05"]), "1/4~1/5");
  assert.equal(dayRanges(["2027-01-04", "2027-01-06", "2027-01-07", "2027-01-11"]), "1/4, 1/6~1/7, 1/11");
  assert.equal(dayRanges(["2027-01-31", "2027-02-01"]), "1/31~2/1");
});

const lec = (slot: "am" | "af" | "pm", class_day: string) => ({ slot, class_day, created_at: `${class_day}T01:00:00Z` });
test("볼 수 있는 강의: 녹화본은 등록한 시간대만, 다른 시간대는 신청한 그날 라이브만", () => {
  const a = app("a", { kind: "online" });
  const moves: CrossMove[] = [{ app_id: "a", day: "2027-01-05", slot: "pm" }];
  assert.equal(slotOpen(a, lec("am", "2027-01-04"), moves, "2027-01-05"), true); // 내 시간 녹화본
  assert.equal(slotOpen(a, lec("pm", "2027-01-05"), moves, "2027-01-05"), true); // 신청한 날 라이브
  assert.equal(slotOpen(a, lec("pm", "2027-01-05"), moves, "2027-01-06"), false); // 다음 날은 녹화본이라 닫혀요
  assert.equal(slotOpen(a, lec("af", "2027-01-05"), moves, "2027-01-05"), false); // 신청 안 한 시간대
  assert.equal(slotOpen(app("b"), lec("pm", "2027-01-05"), moves, "2027-01-05"), false); // 남의 신청
  assert.equal(slotOpen(app("a", { cohort: "2026-12" }), lec("pm", "2026-12-07"), [], "2026-12-20"), true); // 평달은 그대로
});
test("불라방은 당일 신청 가능 · 현장은 전날까지", () => {
  assert.equal(crossAllowed(app("a", { kind: "online" })), true);
  assert.equal(crossAllowed(app("a", { kind: "online", status: "pending" })), false);
  assert.deepEqual(crossDays(["2027-01-04", "2027-01-05"], "2027-01-04", "online"), ["2027-01-04", "2027-01-05"]);
  assert.deepEqual(crossDays(["2027-01-04", "2027-01-05"], "2027-01-04"), ["2027-01-05"]);
  assert.equal(checkCross(app("a", { kind: "online" }), "2027-01-04", "pm", ["2027-01-04"], "2027-01-04").ok, true);
  assert.equal(checkCross(app("a", { kind: "online", course: "solve" }), "2027-01-04", "pm", ["2027-01-04"], "2027-01-04").ok, false);
});
test("신청한 날에는 그 시간 라이브 버튼이 열리고 방송 알림도 가요", () => {
  const a = app("a", { kind: "online" });
  const at = Date.parse("2027-01-05T18:30:00+09:00");
  assert.equal(liveState(a, ["2027-01-05"], at).open, false);
  const st = liveState(a, ["2027-01-05"], at, [{ day: "2027-01-05", slot: "pm" }]);
  assert.equal(st.open && st.slot, "pm");
  const l = { id: "", cohort: "2027-01", course: "start", part: "rc", slot: "pm", title: "", youtube_id: "", created_at: "2027-01-05T09:30:00Z", class_day: "2027-01-05" } as never;
  const s = { ...a, student_no: "111111" } as never;
  assert.deepEqual(liveNos([s], [l]), []);
  assert.deepEqual(liveNos([s], [l], undefined, [{ app_id: "a", day: "2027-01-05", slot: "pm" }]), ["111111"]);
});

test("현장 신청은 다음 주 일요일까지만, 불라방은 제한 없음", () => {
  const days = ["2027-01-05", "2027-01-11", "2027-01-14", "2027-01-18"];
  assert.deepEqual(crossDays(days, "2027-01-04"), ["2027-01-05", "2027-01-11", "2027-01-14"]);
  assert.deepEqual(crossDays(days, "2027-01-10"), ["2027-01-11", "2027-01-14"]); // 일요일에도 다음 주까지
  assert.equal(crossDays(days, "2027-01-04", "online").length, 4);
  assert.deepEqual(crossDays(["2027-01-04", "2027-01-07"], "2026-12-30"), ["2027-01-04", "2027-01-07"]); // 개강 첫 주는 지금 신청돼요
});
test("신청하고 안 온 날: 지난 수업일 · 출석 없음 · 현장만", () => {
  const cd = ["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07"];
  const mv: CrossMove[] = ["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07"].map((day) => ({ app_id: "a", day, slot: "pm" }));
  assert.deepEqual(noShows(app("a"), mv, new Set(["2027-01-05"]), cd, "2027-01-07"), ["2027-01-04", "2027-01-06"]); // 오늘은 아직 안 세요
  assert.deepEqual(noShows(app("a", { kind: "online" }), mv, new Set(), cd, "2027-01-07"), []);
  assert.deepEqual(noShows(app("b"), mv, new Set(), cd, "2027-01-07"), []);
});
