import test from "node:test";
import assert from "node:assert/strict";
import { firstWeek, givenName, inviteDays, notesToCopy, parseWatch, putWatch, watchItems } from "../lib/studentWatch";

const app = (id: string, name: string, o = {}) => ({ id, name, cohort: "2027-01", status: "paid", created_at: `2026-12-3${id}T00:00:00Z`, student_no: null as string | null, ...o });
const base = { promo: { cohort: "2027-01", course: "start" as const, amount: 5000, names: ["홍길동"] }, notes: new Map([["111111", "메모"]]), month: "2026-12", noteMonths: ["2027-01"] };

test("신청한 학생이 먼저 · 할인 명단과 특이사항 자동 포함 · 취소 신청은 신청 전", () => {
  const list = parseWatch(JSON.stringify([{ cohort: "2027-01", name: "김벨라", note: "첫 주 저녁" }, { cohort: "2026-11", name: "지난달", note: "x" }]));
  const items = watchItems({ ...base, list, apps: [app("0", "홍길동"), app("1", "이토익", { student_no: "111111" }), app("1", "김벨라", { status: "cancelled" })] });
  assert.deepEqual(items.map((x) => [x.name, x.app?.id ?? null]), [["이토익", "1"], ["홍길동", "0"], ["김벨라", null]]);
  assert.deepEqual(items[1].notes, ["후기 이벤트 5,000원 할인"]);
});
test("확인 끝이면 빠지고, 다시 적으면 나와요", () => {
  const done = putWatch([], { cohort: "2027-01", name: "홍길동", note: "", done: true });
  assert.equal(watchItems({ ...base, list: done, apps: [] }).length, 0);
  assert.equal(watchItems({ ...base, list: putWatch(done, { cohort: "2027-01", name: "홍 길동", note: "a" }), apps: [] })[0].notes.length, 2);
});
test("깨진 값은 빈 목록", () => { assert.deepEqual(parseWatch("{x"), []); assert.deepEqual(parseWatch('[{"name":1}]'), []); });
test("첫 주 교차수강 안내: 첫 주 수업일 중 내일부터, 신청한 날은 빼요", () => {
  const days = ["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07", "2027-01-11"];
  assert.deepEqual(firstWeek(days), days.slice(0, 4));
  assert.deepEqual(firstWeek(["2027-01-10", "2027-01-11"]), ["2027-01-10"]);
  assert.deepEqual(inviteDays(days, new Set(["2027-01-06"]), "2027-01-04"), ["2027-01-05", "2027-01-07"]);
  assert.deepEqual(inviteDays(days, new Set(), "2027-01-08"), []);
  assert.deepEqual(["홍길동", "김벨", "남궁길동"].map(givenName), ["길동", "김벨", "길동"]);
});
test("적어 둔 내용을 특이사항으로: 한 번만 · 있던 글은 남기고 · 동명이인이면 안 옮겨요", () => {
  const list = [{ cohort: "2027-01", name: "이토익", note: "할인" }, { cohort: "2027-01", name: "김벨라", note: "x" }, { cohort: "2027-01", name: "홍길동", note: "y", noted: true }];
  const apps = [app("0", "이토익", { student_no: "111111" }), app("1", "김벨라", { student_no: "222222" }), app("1", "김벨라", { student_no: "333333" }), app("1", "홍길동", { student_no: "444444" })];
  assert.deepEqual(notesToCopy(list, apps, new Map([["111111", "교대 근무"]])).map((x) => [x.no, x.note]), [["111111", "교대 근무\n할인"]]);
  assert.equal(notesToCopy(list, [app("0", "이토익", { student_no: null })], new Map()).length, 0);
});
test("특이사항에 옮겨진 내용은 상자에 두 번 안 나와요", () => {
  const items = watchItems({ ...base, promo: null, notes: new Map([["111111", "할인\n교대 근무"]]), list: [{ cohort: "2027-01", name: "이토익", note: "할인" }], apps: [app("0", "이토익", { student_no: "111111" })] });
  assert.deepEqual(items[0].notes, ["할인", "특이사항: 교대 근무"]);
});
