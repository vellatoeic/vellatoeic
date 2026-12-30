// 한 계정 기기 수 세기
import { test } from "node:test";
import assert from "node:assert/strict";
import { devicesToLogout, countDevices, deviceOs, deviceVia } from "@/lib/devices";

const now = Date.parse("2027-01-10T00:00:00Z");
const r = (device_id: string, os: string, via: string, last_seen_at = "2027-01-09T00:00:00Z") => ({ device_id, os, via, last_seen_at });

test("아이폰 한 대의 사파리 · 카톡 · 앱은 한 대로 세요", () => {
  assert.equal(countDevices([r("a", "아이폰", "브라우저"), r("b", "아이폰", "카톡"), r("c", "아이폰", "앱")], now).count, 1);
});
test("친구 둘이 아이폰으로 한 계정을 쓰면 두 대, 컴퓨터까지 세 대", () => {
  const two = [r("a", "아이폰", "브라우저"), r("b", "아이폰", "브라우저")];
  assert.equal(countDevices(two, now).count, 2);
  assert.deepEqual(countDevices([...two, r("c", "윈도우", "브라우저")], now), { count: 3, label: "아이폰 2대 · 윈도우" });
});
test("14일 넘게 안 쓴 기기는 빼요", () => {
  assert.equal(countDevices([r("a", "아이폰", "앱"), r("b", "윈도우", "브라우저", "2026-12-20T00:00:00Z")], now).count, 1);
});
test("기기 종류 읽기", () => {
  assert.equal(deviceOs("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)"), "아이폰");
  assert.equal(deviceOs("Mozilla/5.0 (Linux; Android 10; K) Chrome/130 Mobile Safari/537.36"), "안드로이드폰");
  assert.equal(deviceVia("... KAKAOTALK 11", false), "카톡");
  assert.equal(deviceVia("Safari", true), "앱");
  assert.equal(deviceVia("SamsungBrowser/27 Chrome/125 Mobile", false), "삼성 인터넷");
});

const d = (id: string, os: string, via: string, day: string) => ({ student_no: "111111", ...r(id, os, via, `2027-01-${day}T00:00:00Z`) });
test("3대째: 가장 오래 안 쓴 기기만 로그아웃, 이 기기와 최근 기기는 남아요", () => {
  const rows = [d("laptop", "윈도우", "크롬", "08"), d("phone", "아이폰", "브라우저", "05"), d("phone-kakao", "아이폰", "카톡", "02"), d("new", "아이패드", "브라우저", "09")];
  const out = devicesToLogout(rows, "new", now);
  assert.deepEqual(out.sort(), ["phone", "phone-kakao"]);
  const rest = rows.map((x) => ({ ...x, revoked_at: out.includes(x.device_id) ? "2027-01-09T00:00:00Z" : null }));
  assert.equal(countDevices(rest, now).count, 2);
  assert.deepEqual(devicesToLogout(rest, "new", now), []);
});
test("같은 휴대폰의 카톡 로그인은 괜히 로그아웃하지 않아요", () => {
  const rows = [d("phone-kakao", "아이폰", "카톡", "02"), d("laptop", "윈도우", "크롬", "03"), d("phone", "아이폰", "브라우저", "08"), d("new", "아이패드", "브라우저", "09")];
  assert.deepEqual(devicesToLogout(rows, "new", now), ["laptop"]);
});
