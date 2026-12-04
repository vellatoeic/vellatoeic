// 2026-11-30 규칙: 주 마지막 수업 숙제 기한 · 이름+비밀번호 로그인은 지난 기수만 · 스터디 공지는 1주차 수업 뒤
import { test } from "node:test";
import assert from "node:assert/strict";
import { homeworkDeadlineDay, homeworkStampTime, isHomeworkStickerEligible } from "@/lib/schedule";
import { pinLoginAllowed } from "@/lib/socialLogin";
import { day4Of, liveFor, week1LastDay, type Notice } from "@/lib/notices";
import { watchSummary } from "@/lib/watchlist";

const ALL = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10"];
const MW = ["2026-12-01", "2026-12-03", "2026-12-07", "2026-12-09"];

test("숙제 기한: 평일은 다음 날, 그 주 마지막 수업(12/4 금)은 다음 수업일(12/7 월)까지", () => {
  assert.equal(homeworkDeadlineDay("2026-12-01", ALL), "2026-12-02");
  assert.equal(homeworkDeadlineDay("2026-12-04", ALL), "2026-12-07");
  assert.equal(homeworkDeadlineDay("2026-12-03", MW), "2026-12-07"); // 격일반: 목요일 수업 → 다음 수업 월요일
  assert.equal(homeworkDeadlineDay("2026-12-01", MW), "2026-12-02"); // 같은 주에 다음 수업이 있으면 다음 날
  assert.equal(homeworkDeadlineDay("2026-12-10", ALL), "2026-12-11"); // 마지막 수업일 뒤에는 수업이 없어요
});

test("금요일 숙제를 일요일·월요일에 내도 별, 화요일에 내면 별 없음", () => {
  const at = (iso: string) => Date.parse(iso);
  assert.equal(homeworkStampTime("2026-12-04", ALL, at("2026-12-05T10:00:00+09:00")), null); // 다음 날까지는 그대로
  for (const when of ["2026-12-06T21:00:00+09:00", "2026-12-07T09:30:00+09:00"]) {
    const stamp = homeworkStampTime("2026-12-04", ALL, at(when));
    assert.ok(stamp);
    assert.equal(isHomeworkStickerEligible("2026-12-04", stamp), true);
  }
  assert.equal(homeworkStampTime("2026-12-04", ALL, at("2026-12-08T09:00:00+09:00")), null); // 기한이 지나면 지금 시각 그대로 → 별 없음
  assert.equal(isHomeworkStickerEligible("2026-12-04", "2026-12-08T00:00:00Z"), false);
});

test("관리 필요 학생: 금요일 숙제는 월요일까지 미제출로 세지 않아요", () => {
  const att = ALL.slice(0, 4).map((day) => ({ day }));
  const mon = watchSummary(ALL, att, ["2026-12-02", "2026-12-03"], "2026-12-07");
  assert.equal(mon.hwMissing, 0); // 12/4 숙제 기한(12/7)이 아직 남음
  const tue = watchSummary(ALL, [...att, { day: "2026-12-07" }], ["2026-12-02", "2026-12-03"], "2026-12-08");
  assert.equal(tue.hwMissing, 1);
});

test("이름+비밀번호 로그인('둘 다' 기간): 지난 기수(11월) 신청이 있는 학생만", () => {
  assert.equal(pinLoginAllowed([{ cohort: "2026-11" }], "2026-12"), true);
  assert.equal(pinLoginAllowed([{ cohort: "2026-11" }, { cohort: "2026-12" }], "2026-12"), true);
  assert.equal(pinLoginAllowed([{ cohort: "2026-12" }], "2026-12"), false);
});

test("스터디 공지(1주차 수업 뒤): 12/4(금) 수업 다음 날 12/5부터, 개강일부터 25일까지", () => {
  assert.equal(week1LastDay(ALL), "2026-12-04");
  assert.equal(week1LastDay(MW), "2026-12-03");
  const n = { id: "n", title: "스터디", to_label: "", lead: "", sections: [], link_label: null, link_url: null, targets: [], starts_on: "2026-12-01", ends_on: "2099-12-31", popup: true, pinned: false, created_at: "2026-11-09T00:00:00Z", repeat_monthly: true, repeat_days: 25, repeat_after_week1: true } as unknown as Notice;
  const s = [{ course: "solve" as const, track: "all" as const, kind: "onsite" as const, slot: "pm" as const, cohort: "2026-12", start: "2026-12-01", week1End: "2026-12-04" }];
  assert.equal(liveFor(n, s, "2026-12-01"), false);
  assert.equal(liveFor(n, s, "2026-12-04"), false);
  assert.equal(liveFor(n, s, "2026-12-05"), true);
  assert.equal(liveFor(n, s, "2026-12-25"), true);
  assert.equal(liveFor(n, s, "2026-12-26"), false);
  assert.equal(liveFor({ ...n, repeat_after_week1: false }, s, "2026-12-01"), true); // 다른 반복 공지는 개강일부터 그대로
});

// ── 안내된 수강증이 아니면 등록 불가 (2026-12-01) ──
import { receiptVerdict, NOT_RECEIPT } from "@/lib/receipt/verdict";

test("수강증 카드가 아닌 사진: 직접 고르기로도 막고, 글자를 못 읽은 경우만 선생님 확인", () => {
  const s = { cohort: "2026-12", course: "start" as const, track: "all" as const, slot: "am" as const, kind: "onsite" as const, name: "홍길동" };
  const base = { classes: [], kind: null, receipt_name: null, reasons: [] };
  // 마이페이지 같은 다른 화면: 글자는 읽었지만 카드 칸이 없음
  assert.deepEqual(receiptVerdict({ ...base, outcome: "review", ocr_text: "회원번호 본인인증완료 YBM Money", reading: { card: false } }, s, true), { error: NOT_RECEIPT });
  assert.deepEqual(receiptVerdict({ ...base, outcome: "reject", ocr_text: "카카오톡", reading: { card: false } }, s, true), { error: NOT_RECEIPT });
  // 카드는 보이는데 몇 칸이 애매함 → 선생님 확인
  assert.equal("status" in receiptVerdict({ ...base, outcome: "review", ocr_text: "수강생 홍길동 강사 벨라(김지민)", reading: { card: true } }, s, false), true);
  // 글자 읽기를 못 함(꺼짐·상한·시간 초과) → 알 수 없으니 선생님 확인
  assert.equal("status" in receiptVerdict({ ...base, outcome: "skipped", ocr_text: null, reading: {} }, s, false), true);
  assert.equal("status" in receiptVerdict({ ...base, outcome: "review", ocr_text: null, reading: {} }, s, false), true);
});

test("스터디 안내: 4일차 수업일 = 그 달 주 4일 수업일의 네 번째 날 (격일반 · 월요일 개강 달도 같은 기준)", () => {
  assert.equal(day4Of(["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-07"]), "2026-12-04");
  assert.equal(day4Of(["2027-03-01", "2027-03-02", "2027-03-03", "2027-03-04", "2027-03-08"]), "2027-03-04");
  assert.equal(day4Of(["2026-12-01", "2026-12-02"]), "2026-12-02"); // 수업일이 4일보다 적으면 1주차 마지막 날
  assert.equal(day4Of([]), null);
});
