// 학생에게 저절로 뜨는 안내: 안 낸 숙제 · 지난 수업 결석 (2026-12-02)
import { test } from "node:test";
import assert from "node:assert/strict";
import { studentNudges } from "@/lib/studentNudges";

const ALL = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-07", "2026-12-08"];
const set = (...d: string[]) => new Set(d);

test("숙제: 기한이 안 지난 숙제를 안 냈으면 알려요 (오늘까지 / 다음 수업일까지)", () => {
  // 12/2 수업 날 저녁: 12/1 숙제는 오늘(12/2)까지, 12/2 숙제는 12/3까지 → 급한 것 하나
  let n = studentNudges(ALL, set("2026-12-01", "2026-12-02"), set(), "2026-12-02");
  assert.deepEqual(n.map((x) => [x.kind, x.day, x.sub]), [["homework", "2026-12-01", "오늘까지 내면 별 스티커를 받아요"]]);
  // 12/1 숙제를 냈으면 12/2 숙제
  n = studentNudges(ALL, set("2026-12-01", "2026-12-02"), set("2026-12-01"), "2026-12-02");
  assert.equal(n[0].day, "2026-12-02");
  // 금요일(12/4) 숙제는 월요일(12/7)까지: 일요일에도 떠요
  n = studentNudges(ALL, set("2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"), set("2026-12-01", "2026-12-02", "2026-12-03"), "2026-12-06");
  assert.deepEqual([n[0].day, n[0].sub], ["2026-12-04", "12/7(월)까지 내면 별 스티커를 받아요"]);
  // 기한이 지난 숙제는 조르지 않아요
  n = studentNudges(ALL, set("2026-12-01", "2026-12-02", "2026-12-03"), set(), "2026-12-04");
  assert.deepEqual(n.filter((x) => x.kind === "homework").map((x) => x.day), ["2026-12-03"]);
});

test("결석: 가장 최근 지난 수업에 출석 기록이 없을 때만 (오늘 수업은 세지 않아요)", () => {
  let n = studentNudges(ALL, set("2026-12-01"), set("2026-12-01", "2026-12-02"), "2026-12-03");
  assert.deepEqual(n.filter((x) => x.kind === "absent").map((x) => x.day), ["2026-12-02"]);
  // 다음 수업에 나오면 사라져요
  n = studentNudges(ALL, set("2026-12-01", "2026-12-03"), set("2026-12-01", "2026-12-02", "2026-12-03"), "2026-12-04");
  assert.equal(n.some((x) => x.kind === "absent"), false);
  // 개강 첫날에는 아무것도 안 떠요 (첫 수업 숙제는 그날 확인)
  n = studentNudges(ALL, set(), set("2026-12-01"), "2026-12-01");
  assert.equal(n.length, 0);
});

test("마지막 수업일은 숙제가 없어요 · 수업 전이면 아무것도 없어요", () => {
  assert.equal(studentNudges(ALL, set(...ALL), set(...ALL.slice(0, 5)), "2026-12-08").length, 0);
  assert.equal(studentNudges(ALL, set(), set(), "2026-11-30").length, 0);
});
