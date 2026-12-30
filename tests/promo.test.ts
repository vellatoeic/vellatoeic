// 후기 이벤트 교재비 할인 (DB 없이)
import { test } from "node:test";
import assert from "node:assert/strict";
import { calcAmount } from "@/lib/config";
import { isPromoDeposit, parsePromo, promoFor, promoNames } from "@/lib/promo";
import { adjustedBooks } from "@/lib/manualLink";
import { planCohortMove } from "@/lib/cohortMove";
import type { Application } from "@/lib/db";

const promo = parsePromo(JSON.stringify({ cohort: "2027-01", course: "start", amount: 5000, names: ["홍길동", "김벨라"] }));

test("명단·달·반이 모두 맞을 때만 할인, 한 번만", () => {
  assert.equal(promoFor(promo, { name: "홍길동", cohort: "2027-01", course: "start" }), 5000);
  assert.equal(promoFor(promo, { name: "홍 길동", cohort: "2027-01", course: "start" }), 5000);
  assert.equal(promoFor(promo, { name: "홍길동", cohort: "2027-02", course: "start" }), 0);
  assert.equal(promoFor(promo, { name: "홍길동", cohort: "2027-01", course: "solve" }), 0);
  assert.equal(promoFor(promo, { name: "홍길순", cohort: "2027-01", course: "start" }), 0);
  assert.equal(promoFor(promo, { name: "", cohort: "2027-01", course: "start" }), 0);
  assert.equal(promoFor(promo, { name: "홍길동", cohort: "2027-01", course: "start" }, true), 0);
  assert.equal(promoFor(null, { name: "홍길동", cohort: "2027-01", course: "start" }), 0);
});

test("할인된 금액: 현장 3권 25,000 · 택배 29,000, 할인 없으면 그대로", () => {
  assert.equal(calcAmount(["concept", "start_rc", "lc1"], "classroom", 5000), 25000);
  assert.equal(calcAmount(["concept", "start_rc", "lc1"], "delivery", 5000), 29000);
  assert.equal(calcAmount(["lc1"], "classroom"), 10000);
  assert.equal(calcAmount([], "classroom", 5000), 0);
});

test("교재를 고치거나 달을 옮겨도 할인은 그대로", () => {
  const a = { id: "1", cohort: "2027-01", name: "홍길동", course: "start", track: "all", pickup: "classroom", continuing: false, books: ["concept", "start_rc", "lc1"], amount: 25000, discount: 5000, status: "pending" } as unknown as Application;
  assert.equal(adjustedBooks(a, 1, ["lc1"]).amount, 5000);
  const m = planCohortMove(a, "2027-02", 2, []);
  assert.ok(m.ok && m.patch.amount === 25000);
});

test("신청서보다 먼저 온 할인 입금: 명단 이름만 남겨요", () => {
  assert.equal(isPromoDeposit(promo, { name: "홍길동", amount: 25000 }), true);
  assert.equal(isPromoDeposit(promo, { name: "홍길동", amount: 29000 }), true);
  assert.equal(isPromoDeposit(promo, { name: "홍길동", amount: 26000 }), false);
  assert.equal(isPromoDeposit(promo, { name: "아무개", amount: 25000 }), false);
});

test("설정 읽기: 이상한 값은 할인 없음", () => {
  assert.equal(parsePromo(""), null);
  assert.equal(parsePromo('{"cohort":"2027-01","course":"start","amount":50000,"names":[]}'), null);
  assert.deepEqual(promoNames("홍길동, 김벨라  홍길동"), ["홍길동", "김벨라"]);
});
