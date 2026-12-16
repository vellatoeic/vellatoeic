// 녹음 숙제 (SQL 111, 2026-12-16 Vella): LC의 '녹음' 항목 · 3분 이상 · 사진 + 녹음 둘 다 내야 별 · 다시 제출
import { test } from "node:test";
import assert from "node:assert/strict";
import { hasRecording, recLabel, recordingDue, REC_MIN_SECS } from "@/lib/homeworkFormat";
import { deleteHomeworkSticker, listStamps, photoUrls, saveHomeworkAudio, saveHomeworkPhotos, setHomeworkStar } from "@/lib/db";

const BODY = "RC\n1. 개념집 복습\n2. 문제집 5p 풀기\nLC\n1. 영어발음 뽀개기\n2. 녹음 숙제\nPART 2 10문제 따라 읽기";
const PLAIN = "RC\n1. 개념집 복습\nLC\n1. 영어발음 뽀개기";

test("녹음 숙제 찾기: LC 묶음에 '녹음'이 있을 때만 · RC 단과는 해당 없음", () => {
  assert.equal(REC_MIN_SECS, 180);
  assert.equal(hasRecording(BODY, "all"), true);
  assert.equal(hasRecording(BODY, "lc"), true);
  assert.equal(hasRecording(BODY, "rc"), false);
  assert.equal(hasRecording(PLAIN, "all"), false);
  assert.equal(hasRecording("RC\n1. 녹음 파일 듣고 풀기", "all"), false); // RC 묶음의 '녹음'은 녹음 숙제가 아니에요
  assert.equal(hasRecording("LC\n1. 쉐도잉\n녹음해서 제출하기", "all"), true); // 설명 줄에 적어도 돼요
  assert.equal(recLabel(205), "3분 25초");
});

test("그 학생에게 녹음 숙제가 있는 날: 자기 반 글 · 격일반은 다음 수업일 글 · 속성반은 두 반", () => {
  const days = ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17"];
  const posts = [{ course: "start", day: "2026-12-16", body: BODY }, { course: "solve", day: "2026-12-16", body: PLAIN }, { course: "solve", day: "2026-12-17", body: BODY }];
  assert.equal(recordingDue(posts, { course: "start", track: "all" }, "2026-12-16", days), true);
  assert.equal(recordingDue(posts, { course: "start", track: "rc" }, "2026-12-16", days), false);
  assert.equal(recordingDue(posts, { course: "solve", track: "all" }, "2026-12-16", days), false);
  assert.equal(recordingDue(posts, { course: "intensive", track: "all" }, "2026-12-16", days), true);
  assert.equal(recordingDue(posts, { course: "start", track: "all" }, "2026-12-15", days), false);
  // 격일반: 12/15 수업을 듣고 12/16에 올라온 글을 해요
  assert.equal(recordingDue(posts, { course: "start", track: "alt_tt" }, "2026-12-15", days), true);
  assert.equal(recordingDue(posts, { course: "start", track: "alt_mw" }, "2026-12-16", days), false);
  assert.equal(recordingDue(posts, { course: "solve", track: "alt_mw" }, "2026-12-16", days), true);
});

test("사진 + 녹음 둘 다 내야 별: 하나만 내면 대기 · 다 내면 그때 시각으로 · 다시 내도 유지", async () => {
  const app = "cccccccc-2222-4333-8444-555555555555", day = "2026-12-16", cohort = "2026-12";
  const jpg = Buffer.from("x"), wav = { data: Buffer.from("audio"), type: "audio/webm" };
  const done = async () => (await listStamps([app])).homework.filter((h) => h.day === day);
  const raw = async () => (await listStamps([app], true)).homework.find((h) => h.day === day);

  // 사진만: 별로 세지 않아요
  await saveHomeworkPhotos(app, cohort, day, [jpg], "2026-12-16T03:00:00.000Z", true);
  assert.equal((await done()).length, 0);
  assert.equal((await raw())?.pending, "audio");
  // 녹음까지: 별 · 그때 준 시각으로
  await saveHomeworkAudio(app, day, `${cohort}/${app}/${day}-rec-a.webm`, 200, wav, "2026-12-17T14:59:00.000Z");
  assert.equal((await done()).length, 1);
  const first = await raw();
  assert.equal(first?.pending ?? null, null);
  assert.equal(first?.created_at, "2026-12-17T14:59:00.000Z");
  assert.equal(first?.audio_secs, 200);
  const firstPath = first!.audio_path!;
  assert.equal((await photoUrls([firstPath])).size, 1);
  // 다시 녹음: 예전 파일은 지우고 바꿔요 · 낸 시각과 사진은 그대로
  await saveHomeworkAudio(app, day, `${cohort}/${app}/${day}-rec-b.webm`, 260, wav, "2026-12-20T00:00:00.000Z");
  const second = await raw();
  const secondPath = second!.audio_path!;
  assert.equal(second?.audio_secs, 260);
  assert.equal(second?.created_at, "2026-12-17T14:59:00.000Z");
  assert.equal(second?.photos?.length, 1);
  assert.equal((await photoUrls([firstPath])).size, 0);
  // 사진 다시 올리기: 녹음·별 그대로
  await saveHomeworkPhotos(app, cohort, day, [jpg, jpg], "2026-12-21T00:00:00.000Z", true);
  const third = await raw();
  assert.equal(third?.pending ?? null, null);
  assert.equal(third?.created_at, "2026-12-17T14:59:00.000Z");
  assert.equal(third?.audio_secs, 260);
  // 제출 취소: 사진·녹음 모두 지워요
  await deleteHomeworkSticker(app, day);
  assert.equal(await raw(), undefined);
  assert.equal((await photoUrls([secondPath])).size, 0);

  // 녹음 먼저: 사진 대기 → 사진을 내면 별
  await saveHomeworkAudio(app, day, `${cohort}/${app}/${day}-rec-c.webm`, 190, wav);
  assert.equal((await raw())?.pending, "photo");
  assert.equal((await done()).length, 0);
  await saveHomeworkPhotos(app, cohort, day, [jpg], "2026-12-17T14:59:00.000Z", true);
  assert.equal((await done()).length, 1);
  await deleteHomeworkSticker(app, day);

  // 쌤이 별을 붙이면 대기가 풀려요 · 녹음 숙제가 없는 날은 사진만으로 별
  await saveHomeworkPhotos(app, cohort, day, [jpg], undefined, true);
  await setHomeworkStar(app, day);
  assert.equal((await done()).length, 1);
  await deleteHomeworkSticker(app, day);
  await saveHomeworkPhotos(app, cohort, day, [jpg], undefined, false);
  assert.equal((await done()).length, 1);
  await deleteHomeworkSticker(app, day);
});
