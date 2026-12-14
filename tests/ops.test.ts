// 관리 [운영] 집계 (DB 없이)
import { test } from "node:test";
import assert from "node:assert/strict";
import { heardTally, monthRows } from "@/lib/ops";

test("알게 된 경로: 여러 개 고른 학생은 여러 곳에, 기타는 적은 글과 함께, 많은 순서", () => {
  const t = heardTally([
    { name: "가", heard_from: "인스타그램, 친구·지인 추천" },
    { name: "나", heard_from: "인스타그램" },
    { name: "다", heard_from: "기타: 학교 현수막" },
    { name: "라", heard_from: "기타: -" },
    { name: "마", heard_from: null },
    { name: "바", heard_from: "없어진 선택지" },
  ]);
  assert.equal(t.answered, 5);
  assert.equal(t.rows[0].label, "인스타그램");
  assert.deepEqual(t.rows[0].names, ["가", "나"]);
  const etc = t.rows.find((r) => r.label === "기타")!;
  assert.deepEqual(etc.names, ["다", "라"]);
  assert.deepEqual(etc.notes, ["다: 학교 현수막"]);
  assert.equal(t.rows.find((r) => r.label === "친구·지인 추천")!.names.length, 1);
  assert.equal(t.rows.length, 10);
});

test("달별 수강 인원: 학생 단위로 세고, 앞 달에도 수강했으면 이어 듣기", () => {
  const app = (cohort: string, name: string, o: object = {}) => ({ cohort, name, kind: "onsite", course: "start", status: "paid", student_no: null, account_id: null, ...o });
  const apps = [
    app("2026-11", "가", { student_no: 100001 }),
    app("2026-12", "가", { student_no: 100001, status: "shipped" }),
    app("2026-12", "가", { student_no: 100001, course: "solve" }), // 같은 학생의 두 번째 신청
    app("2026-12", "나", { kind: "online", course: "solve" }),
    app("2026-12", "다", { status: "pending" }),
    app("2026-12", "라", { status: "refunded" }),
    app("2026-12", "마", { status: "cancelled" }),
  ];
  const prev = (c: string) => (c === "2026-12" ? "2026-11" : "2026-10");
  const [nov, dec] = monthRows(["2026-11", "2026-12"], apps, prev);
  assert.equal(nov.total, 1);
  assert.equal(nov.again, null); // 앞 달 자료가 없으면 비교하지 않아요
  assert.equal(dec.total, 2);
  assert.equal(dec.onsite, 1);
  assert.equal(dec.online, 1);
  assert.equal(dec.again, 1);
  assert.equal(dec.fresh, 1);
  assert.equal(dec.pending, 1);
  assert.equal(dec.refunded, 1);
});
