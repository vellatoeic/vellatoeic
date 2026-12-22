// 단어 게임 규칙 (2026-12-09)
import { test } from "node:test";
import assert from "node:assert/strict";
import { openDays, questionFor, rng, stageQuestions, stagesOf, starsFor, vocaEligible, type VocaItem } from "@/lib/vocaGame";

const WORDS: VocaItem[] = Array.from({ length: 30 }, (_, i) => [`word${i + 1}`, `뜻${i + 1}`]);

test("30단어 = 10단어씩 3스테이지 · 빈 칸은 빼요", () => {
  assert.deepEqual(stagesOf(WORDS).map((s) => s.length), [10, 10, 10]);
  assert.deepEqual(stagesOf([...WORDS.slice(0, 12), ["", "뜻"], ["x", " "]]).map((s) => s.length), [10, 2]);
});

test("문제: 보기 4개에 정답이 하나, 보기는 서로 달라요 · 방향을 번갈아요", () => {
  const qs = stageQuestions(WORDS.slice(0, 10), WORDS, 7);
  assert.equal(qs.length, 10);
  assert.deepEqual(new Set(qs.map((q) => q.word)).size, 10);
  for (const q of qs) {
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options).size, 4);
    assert.equal(q.options.filter((o) => o === q.answer).length, 1);
    assert.equal(q.answer, q.dir === "meaning" ? q.meaning : q.word);
    assert.equal(q.prompt, q.dir === "meaning" ? q.word : q.meaning);
  }
  assert.deepEqual(qs.map((q) => q.dir).slice(0, 4), ["meaning", "word", "meaning", "word"]);
  // 같은 씨앗이면 같은 문제
  assert.deepEqual(stageQuestions(WORDS.slice(0, 10), WORDS, 7), qs);
});

test("뜻이 같은 단어가 있어도 정답과 같은 글자의 보기는 안 나와요", () => {
  const pool: VocaItem[] = [["a", "같은 뜻"], ["b", "같은 뜻"], ["c", "다른 뜻"], ["d", "또 다른 뜻"], ["e", "새 뜻"]];
  const q = questionFor(pool[0], pool, "meaning", rng(1));
  assert.equal(q.options.filter((o) => o === "같은 뜻").length, 1);
});

test("별: 0번 틀리면 3개 · 2번까지 2개 · 그 밖은 1개", () => {
  assert.deepEqual([0, 1, 2, 3, 9].map(starsFor), [3, 2, 2, 1, 1]);
});

test("열린 DAY = 지난 수업 횟수(최대 18) · 대상은 시작반 · 문풀반 · 속성반", () => {
  assert.deepEqual([0, 1, 7, 16, 20].map(openDays), [0, 1, 7, 16, 18]);
  assert.deepEqual(["start", "intensive", "solve", "other"].map((course) => vocaEligible({ course })), [true, true, true, false]);
});

test("보기에 정답이 둘 나오지 않아요: 뜻이 같거나 겹치는 줄은 보기에서 빠져요 (특별 게임 · 전치사-접속부사)", async () => {
  const { questionFor, rng, sameSense } = await import("../lib/vocaGame");
  const pool: [string, string][] = [["because", "때문에"], ["because of", "때문에"], ["though", "그럼에도 불구하고"], ["even so", "그럼에도 불구하고"], ["despite", "불구하고"], ["however", "하지만, 그러나"], ["therefore", "그러므로"], ["unless", "~이 아니라면"], ["during", "동안에"], ["whereas", "반면에"]];
  assert.equal(sameSense("불구하고", "그럼에도 불구하고"), true);
  assert.equal(sameSense("때문에", "동안에"), false);
  for (let seed = 1; seed <= 60; seed++) {
    const a = questionFor(pool[0], pool, "word", rng(seed)); // '때문에' → because
    assert.equal(a.options.includes("because of"), false);
    assert.equal(a.options.length, 4);
    const b = questionFor(pool[4], pool, "word", rng(seed)); // '불구하고' → despite
    assert.equal(b.options.includes("though") || b.options.includes("even so"), false);
    const c = questionFor(pool[2], pool, "meaning", rng(seed)); // though → '그럼에도 불구하고'
    assert.equal(c.options.includes("불구하고"), false);
    assert.equal(c.options.filter((o) => o === c.answer).length, 1);
  }
});
