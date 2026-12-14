// 관리 [운영] 집계 (DB 없이)
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildLeads, heardTally, keepRow, leadCopyText } from "@/lib/ops";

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

const app = (cohort: string, name: string, o: object = {}) => ({ id: `${cohort}-${name}`, cohort, name, course: "start", track: "all", status: "paid", created_at: `${cohort}-01T00:00:00Z`, student_no: null as string | null, account_id: null as string | null, ...o });

test("이어 듣기: 앞 달 납부 완료 학생 중 다음 달 신청(입금 대기 포함)한 학생, 환불·취소는 안 한 것으로", () => {
  const apps = [
    app("2026-12", "가", { student_no: "100001" }), app("2027-01", "가", { student_no: "100001", status: "pending" }),
    app("2026-12", "나", { account_id: "acc-b" }), app("2027-01", "나", { account_id: "acc-b", status: "refunded" }),
    app("2026-12", "다"), app("2027-01", "다", { status: "shipped" }),
    app("2026-12", "라"),
    app("2026-12", "마", { status: "pending" }), // 12월 미납은 대상이 아니에요
  ];
  const k = keepRow(apps, "2026-12", "2027-01");
  assert.equal(k.total, 4);
  assert.equal(k.stay, 2);
  assert.deepEqual(k.left.map((a) => a.name), ["나", "라"]);
});

test("잠재 고객: 특강 비수강생 + 가입만 한 사람, 등록하면 자동으로 등록함, 관리자 계정은 빼요", () => {
  const link = (account_id: string, o: object = {}) => ({ provider: "kakao", account_id, email: null, nickname: `별명-${account_id}`, created_at: "2026-12-01T00:00:00Z", last_login_at: "2026-12-10T00:00:00Z", ...o });
  const pr = (account_id: string, name: string, o: object = {}) => ({ id: `p-${account_id}`, account_id, student_no: null as string | null, name, phone: "01012345678", news_opt_in: true, created_at: "2026-12-05T00:00:00Z", ...o });
  const leads = buildLeads({
    prospects: [pr("p1", "특강만"), pr("p2", "특강뒤등록", { student_no: "200002" }), pr("p3", "동의없음", { news_opt_in: false })],
    links: [link("p1"), link("p2"), link("p3"), link("s1"), link("s2"), link("stu"), link("adm"), link("s3")],
    apps: [app("2027-01", "특강뒤등록", { student_no: "200002" }), app("2026-12", "학생", { account_id: "stu" }), app("2027-01", "관리하던사람", { account_id: "s2", status: "pending" }), app("2026-12", "환불", { account_id: "s3", status: "refunded" })],
    specialsOf: (id) => (id === "p-p1" ? ["12/18(금) 적중 모의고사 + 풀이"] : []),
    notes: [{ account_id: "p1", status: "contacted", note: "문의 옴" }, { account_id: "s2", status: "contacted", note: null }],
    skip: new Set(["adm"]),
  });
  const by = new Map(leads.map((l) => [l.account_id, l]));
  assert.deepEqual([...by.keys()].sort(), ["p1", "p2", "p3", "s1", "s2"]); // 학생(stu) · 관리자(adm) · 신청한 적 있는 계정(s3)은 없어요
  assert.equal(by.get("p1")!.status, "contacted");
  assert.equal(by.get("p1")!.note, "문의 옴");
  assert.deepEqual(by.get("p1")!.specials, ["12/18(금) 적중 모의고사 + 풀이"]);
  assert.equal(by.get("p2")!.status, "joined");
  assert.equal(by.get("p2")!.joinedCohort, "2027-01");
  assert.equal(by.get("s1")!.type, "signup");
  assert.equal(by.get("s1")!.status, "todo");
  assert.equal(by.get("s2")!.status, "joined"); // 관리하던 사람이 등록하면 남겨서 보여줘요
  // 번호 복사는 소식 동의한 사람만
  assert.equal(leadCopyText(leads), "특강만\t01012345678\n특강뒤등록\t01012345678");
});
