// 숙제 사이트 제출 (SQL 55, 2026-12-01): 사진 저장·교체·삭제, 보관 기간, 반별 숙제 글
import { test } from "node:test";
import assert from "node:assert/strict";
import { keepFrom } from "@/lib/homeworkPhotos";
import { deleteHomeworkSticker, deletePhotosBefore, listHomeworkPosts, listStamps, photoUrls, saveHomeworkPhotos, saveHomeworkPost } from "@/lib/db";

test("숙제 사진 보관: 그 달 사진은 다음 달 개강 전날까지", () => {
  assert.equal(keepFrom("2027-01", "2027-01-04", "2026-12-28"), "2026-12"); // 1월 개강 전: 12월 사진 보관
  assert.equal(keepFrom("2027-01", "2027-01-04", "2027-01-03"), "2026-12"); // 개강 전날까지
  assert.equal(keepFrom("2027-01", "2027-01-04", "2027-01-04"), "2027-01"); // 개강일부터 12월 사진 정리
  assert.equal(keepFrom("2026-12", undefined, "2026-12-01"), "2026-11"); // 수업일을 모르면 지우지 않는 쪽으로
});

test("숙제 사진 제출: 저장 · 다시 내면 바꿈 · 처음 낸 시각 유지 · 취소하면 사진도 삭제", async () => {
  const app = "11111111-2222-4333-8444-555555555555";
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
  await saveHomeworkPhotos(app, "2026-12", "2026-12-02", [jpg, jpg], "2026-12-03T14:59:59.000Z");
  let row = (await listStamps([app])).homework.find((h) => h.day === "2026-12-02")!;
  assert.equal(row.photos?.length, 2);
  assert.equal(row.created_at, "2026-12-03T14:59:59.000Z");
  assert.equal((await photoUrls(row.photos!)).size, 2);
  const first = row.photos!;
  await new Promise((r) => setTimeout(r, 5));
  await saveHomeworkPhotos(app, "2026-12", "2026-12-02", [jpg]);
  row = (await listStamps([app])).homework.find((h) => h.day === "2026-12-02")!;
  assert.equal(row.photos?.length, 1);
  assert.equal(row.created_at, "2026-12-03T14:59:59.000Z"); // 별을 잃지 않게 처음 낸 시각 그대로
  assert.equal((await photoUrls(first)).size, 0); // 예전 사진은 지워져요
  await deleteHomeworkSticker(app, "2026-12-02");
  assert.equal((await photoUrls(row.photos!)).size, 0);
  // 지난달 사진 정리: 기록(별)은 남고 사진만
  await saveHomeworkPhotos(app, "2026-11", "2026-11-20", [jpg]);
  assert.equal(await deletePhotosBefore("2026-12"), 1);
  assert.ok((await listStamps([app])).homework.some((h) => h.day === "2026-11-20"));
});

test("숙제 글: 기수·반·날짜마다 하나, 다시 저장하면 바뀜", async () => {
  await saveHomeworkPost("2026-12", "solve", "2026-12-02", "RC p.12~15");
  await saveHomeworkPost("2026-12", "start", "2026-12-02", "개념집 1강");
  await saveHomeworkPost("2026-12", "solve", "2026-12-02", "RC p.16~20");
  const posts = await listHomeworkPosts("2026-12");
  assert.equal(posts.filter((p) => p.day === "2026-12-02").length, 2);
  assert.equal(posts.find((p) => p.course === "solve")?.body, "RC p.16~20");
  assert.equal((await listHomeworkPosts("2026-11")).length, 0);
});
