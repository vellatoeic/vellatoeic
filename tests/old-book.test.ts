// 이전 버전 교재 학생에게만 단어 테스트 답안 버튼 (2026-12-28)
import { test } from "node:test";
import assert from "node:assert/strict";
import { oldBookAnswer, oldBookIds } from "@/lib/oldBook";

const url = "https://blog.naver.com/vella_toeic/1";
const solve = { id: "a", course: "solve", track: "all" };
test("이전 교재: 표시한 문풀반·속성반 학생에게만 보여요", () => {
  assert.equal(oldBookAnswer(solve, "a,b", url)?.url, url);
  assert.equal(oldBookAnswer({ id: "b", course: "intensive", track: "all" }, "a, b", url)?.course, "solve");
  assert.equal(oldBookAnswer({ ...solve, id: "c" }, "a,b", url), null); // 새 교재 학생
  assert.equal(oldBookAnswer({ ...solve, course: "start" }, "a", url), null); // 시작반
  assert.equal(oldBookAnswer({ ...solve, track: "lc" }, "a", url), null); // LC 단과는 RC 교재가 없어요
  assert.equal(oldBookAnswer(solve, "a", ""), null); // 링크를 아직 안 넣음
  assert.equal(oldBookAnswer(solve, "", url), null);
  assert.deepEqual(oldBookIds(" a,,b,a "), ["a", "b"]);
});
