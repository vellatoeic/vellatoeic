import test from "node:test";
import assert from "node:assert/strict";
import { inDefaultView, showYbmOrder } from "../lib/deliveryView";

test("불라방 교재 기본 화면: 새 달은 전부, 이전 달은 처리할 것만", () => {
  const months = ["2026-12", "2027-01"];
  assert.equal(inDefaultView({ cohort: "2027-01", status: "paid" }, months), true);
  assert.equal(inDefaultView({ cohort: "2027-01", status: "shipped" }, months), true);
  assert.equal(inDefaultView({ cohort: "2026-12", status: "shipped" }, months), false);
  assert.equal(inDefaultView({ cohort: "2026-12", status: "paid" }, months), true); // 아직 안 보낸 교재는 빠지지 않게
  assert.equal(inDefaultView({ cohort: "2026-11", status: "paid" }, months), false);
  assert.equal(inDefaultView({ cohort: "2026-12", status: "shipped" }, ["2026-12"]), true);
});

test("인강 주문: 발송 전은 항상, 발송 완료는 7일(지난 발송 보기 60일)", () => {
  const now = Date.parse("2026-12-30T00:00:00Z");
  assert.equal(showYbmOrder({ status: "paid", created_at: "2026-10-01T00:00:00Z" }, false, now), true);
  assert.equal(showYbmOrder({ status: "shipped", shipped_at: "2026-12-26T00:00:00Z", created_at: "2026-12-25T00:00:00Z" }, false, now), true);
  assert.equal(showYbmOrder({ status: "shipped", shipped_at: "2026-11-20T00:00:00Z", created_at: "2026-11-19T00:00:00Z" }, false, now), false);
  assert.equal(showYbmOrder({ status: "shipped", shipped_at: "2026-11-20T00:00:00Z", created_at: "2026-11-19T00:00:00Z" }, true, now), true);
});
