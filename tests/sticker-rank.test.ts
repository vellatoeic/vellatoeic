// 스티커 순위 (선물 상자 맨 위 가로 막대) 규칙 테스트 — DB 없이 계산만
import { test } from "node:test";
import assert from "node:assert/strict";
import { barPercent, splitGroups, stickerRanks } from "@/lib/stickerRank";

const e = (name: string, score: number) => ({ id: name, name, score });

test("스티커 많은 순서로 1~5등까지만", () => {
  const r = stickerRanks([e("가", 10), e("나", 30), e("다", 20), e("라", 5), e("마", 25), e("바", 1), e("사", 15)]);
  assert.deepEqual(r.map((g) => [g.rank, g.score]), [[1, 30], [2, 25], [3, 20], [4, 15], [5, 10]]);
});

test("같은 개수는 같은 등수(공동)이고 다음 등수는 바로 이어져요", () => {
  const r = stickerRanks([e("나", 30), e("가", 30), e("다", 28), e("라", 28), e("마", 27)]);
  assert.deepEqual(r.map((g) => g.rank), [1, 2, 3]);
  assert.deepEqual(r[0].people.map((p) => p.name), ["가", "나"]); // 같은 등수 안에서는 이름순
  assert.equal(r[1].people.length, 2);
});

test("공동이 많아도 5등 묶음 안의 학생은 모두 보여요", () => {
  const many = Array.from({ length: 40 }, (_, i) => e(`학생${i}`, 31));
  const r = stickerRanks([...many, e("가", 30), e("나", 29), e("다", 28), e("라", 27), e("마", 26)]);
  assert.equal(r.length, 5);
  assert.equal(r[0].people.length, 40);
  assert.equal(r.at(-1)!.score, 27);
});

test("스티커 0개는 순위에 없고, 학생이 없으면 빈 목록", () => {
  assert.deepEqual(stickerRanks([e("가", 0)]), []);
  assert.deepEqual(stickerRanks([]), []);
  assert.equal(stickerRanks([e("가", 3), e("나", 0)]).length, 1);
});

test("막대 길이: 다 모으면 100%, 아주 적어도 숫자가 보이게 최소 8%", () => {
  assert.equal(barPercent(31, 31), 100);
  assert.equal(barPercent(1, 31), 8);
  assert.equal(barPercent(16, 31), 52);
  assert.equal(barPercent(5, 0), 0);
});

test("같은 등수 안에서 출석·숙제 개수가 같은 학생은 한 묶음", () => {
  const g = splitGroups([
    { id: "a", name: "가", score: 20, att: 12, hw: 8 },
    { id: "b", name: "나", score: 20, att: 11, hw: 9 },
    { id: "c", name: "다", score: 20, att: 12, hw: 8 },
  ]);
  assert.equal(g.length, 2);
  assert.deepEqual(g[0].people.map((p) => p.name), ["가", "다"]);
  assert.deepEqual([g[0].att, g[0].hw, g[1].att, g[1].hw], [12, 8, 11, 9]);
});
