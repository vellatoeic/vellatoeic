// 특강 규칙 (SQL 52): 특강마다 보증금·후기·오픈 시각 / 네이버 후기 캡처 판정
import { test } from "node:test";
import assert from "node:assert/strict";
import { isMockSpecial, needsDeposit, opensLabel, specialConfirmed, specialOpened, specialRegistrationOpen } from "@/lib/special";
import { draftRules } from "@/lib/specialPlan";
import { judgeNaverReview } from "@/lib/specialReview";

test("보증금: 특강에 정한 값이 우선, 비어 있으면 날짜 규칙(11월까지 보증금 · 12월부터 없음)", () => {
  assert.equal(needsDeposit({ event_date: "2026-12-05", deposit_required: true }), true);
  assert.equal(needsDeposit({ event_date: "2026-12-19", deposit_required: false }), false);
  assert.equal(needsDeposit({ event_date: "2026-11-27", deposit_required: null }), true);
  assert.equal(needsDeposit({ event_date: "2026-12-05" }), false);
});

test("12월 1회차 보증금 특강: 입금 대기는 확정 전, 입금 확인되면 확정 / 2회차(보증금 없음)는 바로 확정", () => {
  assert.equal(specialConfirmed({ mode: "onsite", deposit: "pending" }, "2026-12-05"), false);
  assert.equal(specialConfirmed({ mode: "onsite", deposit: "paid" }, "2026-12-05"), true);
  assert.equal(specialConfirmed({ mode: "onsite", deposit: null }, "2026-12-19"), true);
  assert.equal(specialConfirmed({ mode: "onsite", deposit: "cancelled" }, "2026-12-19"), false);
});

test("신청 오픈: 12/14(월) 0시 전에는 닫혀 있고 안내가 나와요", () => {
  const e = { event_date: "2026-12-19", starts_at: "10:00", registration_deadline: null, opens_at: "2026-12-13T15:00:00.000Z" };
  const before = Date.parse("2026-12-13T23:59:00+09:00"), after = Date.parse("2026-12-14T00:00:00+09:00");
  assert.equal(specialOpened(e, before), false);
  assert.equal(specialRegistrationOpen(e, before), false);
  assert.equal(opensLabel(e, before), "12/14(월) 00:00부터 신청해요");
  assert.equal(specialRegistrationOpen(e, after), true);
  assert.equal(opensLabel(e, after), null);
  assert.equal(specialRegistrationOpen({ ...e, opens_at: null }, before), true);
});

test("초안 기본 규칙: 1회차 보증금 / 2회차 후기 + 그 주 월요일 0시 오픈", () => {
  assert.deepEqual(draftRules(1, "2026-12-05"), { deposit_required: true, review_required: false, opens_at: null });
  assert.deepEqual(draftRules(2, "2026-12-19"), { deposit_required: false, review_required: true, opens_at: "2026-12-13T15:00:00.000Z" });
  assert.equal(draftRules(2, "2027-03-19").opens_at, "2027-03-14T15:00:00.000Z"); // 금요일 특강 → 그 주 월요일(3/15) 0시
});

test("개인번호 안내는 모의고사 특강만", () => {
  assert.equal(isMockSpecial({ title: "적중 모의고사 + 풀이" }), true);
  assert.equal(isMockSpecial({ title: "PART 5 액기스 특강" }), false);
});

test("네이버 후기 판정: 후기 글자 + 학원 글자 + 충분한 글자 수", () => {
  const good = "YBM어학원 부산서면센터\n방문자 리뷰 132\n벨라쌤 수업 듣고 토익 점수가 많이 올랐어요 설명이 정말 쉬워요 추천합니다";
  assert.deepEqual(judgeNaverReview(good), { ok: true });
  assert.equal(judgeNaverReview("리뷰").ok, false); // 글자가 너무 적음
  assert.equal(judgeNaverReview("오늘 점심은 김치찌개를 먹었고 저녁에는 친구와 영화를 보러 갔어요 정말 즐거운 하루였습니다").ok, false); // 후기 화면 아님
  assert.equal(judgeNaverReview("맛집 방문자 리뷰 사장님이 친절하고 음식이 정말 맛있어요 다음에 또 올게요 주차도 편해요").ok, false); // 다른 가게 후기
});

import { reviewLink } from "@/lib/specialReview";
test("후기 쓰는 곳 주소: https 네이버 주소만 버튼으로", () => {
  assert.equal(reviewLink("https://naver.me/abcd"), "https://naver.me/abcd");
  assert.ok(reviewLink(" https://m.place.naver.com/place/123/review/visitor "));
  assert.equal(reviewLink("http://naver.me/abcd"), "");
  assert.equal(reviewLink("https://naver.com.evil.kr/x"), "");
  assert.equal(reviewLink("https://evilnaver.com/x"), "");
  assert.equal(reviewLink("javascript:alert(1)"), "");
  assert.equal(reviewLink(""), "");
  assert.equal(reviewLink(null), "");
});
