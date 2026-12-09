import { test } from "node:test";
import assert from "node:assert/strict";
import { plain, toReviews } from "../lib/ybmReviews";

test("YBM 후기: 글은 그대로, HTML 조각만 글자로 되돌려요", () => {
  assert.equal(plain("벨라쌤 >__&lt ♥"), "벨라쌤 >__< ♥");
  assert.equal(plain("첫 줄\r\n\r\n\r\n\r\n둘째 줄<br>셋째 <b>줄</b>"), "첫 줄\n\n둘째 줄\n셋째 줄");
});

test("YBM 후기: 목록을 후기 카드로 바꿔요 (어학원/불라방 · 건수)", () => {
  const { reviews, total } = toReviews({ cnt: 524, list: [
    { shortReview: "최고", detailReview: "좋았어요", kname: "이*린", regDate: "2026.11.26", langBgName: "650 목표", lecCode: "1404811" },
    { shortReview: "굿", detailReview: "집에서 들었어요", kname: "김*림", regDate: "2026.11.26", langBgName: "650 목표", lecCode: "1404812" },
    { shortReview: "", detailReview: "" },
  ] });
  assert.equal(total, 524);
  assert.equal(reviews.length, 2);
  assert.equal(reviews[0].who, "이*린 · 650 목표 · 어학원 · 2026.11.26");
  assert.match(reviews[1].who, /불라방/);
});

test("YBM 후기: 모양이 다르면 빈 목록 (예전 후기로 넘어가요)", () => {
  assert.deepEqual(toReviews(null), { reviews: [], total: null });
  assert.deepEqual(toReviews({ list: "x" }), { reviews: [], total: null });
});
