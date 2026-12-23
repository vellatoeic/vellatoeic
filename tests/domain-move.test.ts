// 도메인 이사 (vellatoeic.vercel.app → www.vellatoeic.com) · 새 도메인 로그인 다리 테스트 (DB 없이)
import { test } from "node:test";
import assert from "node:assert/strict";
import { OAUTH_VIA_OLD, OLD_SITE_URL, SITE_URL } from "@/lib/config";
import { boxOpen, boxSeal } from "@/lib/auth";
import { callbackUrl, randomToken } from "@/lib/socialAuth";
import { BRIDGE_MS, bridgeStart, isBridgeId, openBridge, packBridge } from "@/lib/oauthBridge";
import nextConfig from "../next.config";

const profile = { sub: "kakao-123", email: "s@example.com", nickname: "학생", photo: null };

test("정식 주소는 새 도메인, 옛 주소는 따로 기억해요", () => {
  assert.equal(SITE_URL, "https://www.vellatoeic.com");
  assert.equal(OLD_SITE_URL, "https://vellatoeic.vercel.app");
});

test("옛 주소만 새 주소로 영구 이동(308)하고 /api/ 아래는 옮기지 않아요", async () => {
  const rules = await nextConfig.redirects!();
  assert.equal(rules.length, 1);
  const r = rules[0];
  assert.equal(r.permanent, true);
  assert.deepEqual(r.has, [{ type: "host", value: new URL(OLD_SITE_URL).host }]);
  assert.equal(r.destination, `${SITE_URL}/:path`);
  assert.equal(r.source, "/:path((?!api/).*)");
  const moved = (path: string) => /^(?!api\/).*$/.test(path.slice(1));
  assert.equal(moved("/check"), true);
  assert.equal(moved("/"), true);
  assert.equal(moved("/class/tests"), true);
  assert.equal(moved("/api/bank-sms"), false); // 입금 문자 단축어
  assert.equal(moved("/api/firsttoeic"), false); // 첫토익 성적
  assert.equal(moved("/api/auth/kakao/callback"), false); // 옛 주소로 등록된 로그인
});

test("확인값 모양: 서버가 만든 값만 받아요", () => {
  assert.equal(isBridgeId(randomToken()), true);
  assert.equal(isBridgeId(""), false);
  assert.equal(isBridgeId(null), false);
  assert.equal(isBridgeId("short"), false);
  assert.equal(isBridgeId("https://evil.example/aaaaaaaaaaaaaaaaaaaa"), false);
});

test("꾸러미: 같은 로그인 종류 · 같은 확인값 · 2분 안이면 계정 정보가 그대로 넘어와요", () => {
  const state = randomToken();
  const sealed = boxSeal(packBridge("kakao", profile, state));
  assert.ok(!sealed.includes("example.com") && !sealed.includes("kakao-123")); // 주소창에 계정 정보가 보이지 않아요
  assert.deepEqual(openBridge(boxOpen(sealed), "kakao", state), profile);
});

test("꾸러미: 다른 브라우저(확인값 다름) · 다른 로그인 종류 · 시간 지남 · 고친 꾸러미는 모두 거절", () => {
  const state = randomToken(), now = Date.now();
  const plain = packBridge("kakao", profile, state, now);
  assert.equal(openBridge(plain, "kakao", randomToken(), now), null);
  assert.equal(openBridge(plain, "google", state, now), null);
  assert.equal(openBridge(plain, "kakao", undefined, now), null);
  assert.equal(openBridge(plain, "kakao", state, now + BRIDGE_MS), null);
  assert.equal(openBridge(plain, "kakao", state, now - 1000), null);
  assert.ok(openBridge(plain, "kakao", state, now + BRIDGE_MS - 1));
  const sealed = boxSeal(plain);
  assert.equal(openBridge(boxOpen(`${sealed.slice(0, -2)}xx`), "kakao", state, now), null);
  assert.equal(openBridge(boxOpen("fail"), "kakao", state, now), null);
  assert.equal(openBridge(JSON.stringify({ p: "kakao", b: state, t: now, sub: "" }), "kakao", state, now), null);
});

test("로그인 시작: 콘솔 등록 전에는 새 주소 → 옛 주소를 거치고, 미리보기 주소·내 컴퓨터는 평소대로", () => {
  const id = randomToken();
  assert.equal(bridgeStart(SITE_URL, true, null, true), "via-old");
  assert.equal(bridgeStart(OLD_SITE_URL, true, id, true), "relay");
  assert.equal(bridgeStart(OLD_SITE_URL, true, null, true), "to-new"); // 옛 주소에서 그냥 시작 → 새 주소에서 다시
  assert.equal(bridgeStart(OLD_SITE_URL, true, "x", true), "to-new");
  assert.equal(bridgeStart(OLD_SITE_URL, true, id, false), "to-new"); // 꺼진 로그인 종류
  assert.equal(bridgeStart("https://vellatoeic-git-domain-move-vella-toeic.vercel.app", true, null, true), "direct");
  assert.equal(bridgeStart("http://localhost:3000", true, id, true), "direct");
});

test("로그인 시작: 콘솔 등록 뒤(스위치 끔)에는 새 주소에서 바로, 옛 주소는 새 주소로", () => {
  assert.equal(bridgeStart(SITE_URL, false, null, true), "direct");
  assert.equal(bridgeStart(OLD_SITE_URL, false, randomToken(), true), "to-new");
  assert.equal(bridgeStart(OLD_SITE_URL, false, null, true), "to-new");
});

test("콘솔에 등록한 돌아오는 주소와 글자까지 같아요 (2026-12-23 Vella가 새 주소 추가 · 옛 주소 유지)", () => {
  assert.equal(callbackUrl(SITE_URL, "kakao"), "https://www.vellatoeic.com/api/auth/kakao/callback");
  assert.equal(callbackUrl(SITE_URL, "google"), "https://www.vellatoeic.com/api/auth/google/callback");
  assert.equal(callbackUrl(OLD_SITE_URL, "kakao"), "https://vellatoeic.vercel.app/api/auth/kakao/callback");
  assert.equal(callbackUrl(OLD_SITE_URL, "google"), "https://vellatoeic.vercel.app/api/auth/google/callback");
});

test("지금은 새 주소에서 바로 로그인해요 (다리 스위치 꺼짐)", () => {
  assert.equal(OAUTH_VIA_OLD, false);
  assert.equal(bridgeStart(SITE_URL, OAUTH_VIA_OLD, null, true), "direct");
  assert.equal(bridgeStart(OLD_SITE_URL, OAUTH_VIA_OLD, null, true), "to-new");
});
