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

import { answerLabel, fixBookNames, homeworkSections, photoLimit, sectionsForTrack, vocaTestNo } from "@/lib/homeworkFormat";

test("숙제 글 모양: RC/LC 줄 = 과목, 번호 줄 = 항목, 아래 줄 = 설명 · 단과는 자기 과목만", () => {
  const body = "RC\n\n1. 개념집 진도 복습\n별표 위주 필기는 반드시 암기!\n\n2. 문제집 5p 풀기\n\n4. 단어일기 DAY 1\n(RC 본 교재 뒷편에 있습니다-!)\n모두 암기해오기\n\n■ LC\n1) 영어발음 뽀개기\n필기 위주 복습";
  const sec = homeworkSections(body);
  assert.deepEqual(sec.map((x) => x.subject), ["RC", "LC"]);
  assert.deepEqual(sec[0].items.map((x) => x.no), ["1", "2", "4"]);
  assert.deepEqual(sec[0].items[2], { no: "4", title: "단어일기 DAY 1", notes: ["(RC 본 교재 뒷편에 있습니다-!)", "모두 암기해오기"] });
  assert.equal(sec[1].items[0].title, "영어발음 뽀개기");
  assert.deepEqual(sectionsForTrack(sec, "rc").map((x) => x.subject), ["RC"]);
  assert.deepEqual(sectionsForTrack(sec, "lc").map((x) => x.subject), ["LC"]);
  assert.equal(sectionsForTrack(sec, "alt_mw").length, 2);
  // 제목 없이 쓴 글은 그대로 한 묶음, 누구에게나
  const plain = homeworkSections("교재 p.12~15 풀기\n채점한 사진 올리기");
  assert.equal(plain.length, 1);
  assert.equal(plain[0].subject, null);
  assert.equal(sectionsForTrack(plain, "lc").length, 1);
  assert.equal(homeworkSections("  \n").length, 0);
});

test("숙제 글 사진: 붙이기 · 글 저장해도 사진 유지 · 빼기", async () => {
  const { addHomeworkPostPhotos, removeHomeworkPostPhoto } = await import("@/lib/db");
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
  await addHomeworkPostPhotos("2027-01", "start", "2027-01-05", [jpg]);
  await saveHomeworkPost("2027-01", "start", "2027-01-05", "RC\n1. 복습");
  let post = (await listHomeworkPosts("2027-01"))[0];
  assert.equal(post.body, "RC\n1. 복습");
  assert.equal(post.photos?.length, 1);
  assert.equal((await photoUrls(post.photos!)).size, 1);
  await removeHomeworkPostPhoto("2027-01", "start", "2027-01-05", post.photos![0]);
  post = (await listHomeworkPosts("2027-01"))[0];
  assert.equal(post.photos?.length, 0);
});

test("격일반 숙제: 내 수업 다음 수업일(안 듣는 날)에 올라온 글", async () => {
  const { homeworkSourceDay } = await import("@/lib/homeworkFormat");
  const all = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-07"];
  assert.equal(homeworkSourceDay("2026-12-01", all, true), "2026-12-02"); // 월수반 DAY 1 → DAY 2 글
  assert.equal(homeworkSourceDay("2026-12-03", all, true), "2026-12-04"); // DAY 3 → DAY 4 글
  assert.equal(homeworkSourceDay("2026-12-02", all, true), "2026-12-03"); // 화목반 DAY 2 → DAY 3 글
  assert.equal(homeworkSourceDay("2026-12-07", all, true), null); // 마지막 수업 뒤에는 없음
  assert.equal(homeworkSourceDay("2026-12-01", all, false), "2026-12-01"); // 주 4일·단과·속성반은 그날 글
});

test("숙제 검사: 넘기면 도장 · 코멘트 · 학생 답글(자기 것만) · 다시 내면 검사 표시가 지워져요", async () => {
  const { addHomeworkFeedback, listHomeworkFeedback, setFeedbackReply, setHomeworkReview } = await import("@/lib/db");
  const app = "aaaaaaaa-2222-4333-8444-555555555555", other = "bbbbbbbb-2222-4333-8444-555555555555";
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
  await saveHomeworkPhotos(app, "2026-12", "2026-12-03", [jpg]);
  await setHomeworkReview(app, "2026-12-03", "good");
  let row = (await listStamps([app])).homework.find((h) => h.day === "2026-12-03")!;
  assert.equal(row.stamp, "good");
  assert.ok(row.reviewed_at);
  const f = await addHomeworkFeedback({ app_id: app, day: "2026-12-03", photo_path: row.photos![0], x: 0.4, y: 0.2, body: "주어·동사 표시" });
  assert.equal(await setFeedbackReply(f.id, [other], "남의 답글"), false); // 다른 학생은 답글을 못 달아요
  assert.equal(await setFeedbackReply(f.id, [app], "네 고칠게요"), true);
  assert.equal((await listHomeworkFeedback([app]))[0].reply, "네 고칠게요");
  await new Promise((r) => setTimeout(r, 5));
  await saveHomeworkPhotos(app, "2026-12", "2026-12-03", [jpg]); // 다시 제출 → 다시 검사
  row = (await listStamps([app])).homework.find((h) => h.day === "2026-12-03")!;
  assert.equal(row.stamp ?? null, null);
  assert.equal(row.reviewed_at ?? null, null);
});

test("숙제 글: '[단어 테스트 답안]' 줄이 있으면 사진을 접어 두고, 그 줄은 숙제 항목으로 안 보여요", () => {
  const body = "RC\n4. 단어일기 DAY 3\n모두 암기 후 22p 테스트보고 채점\n\n[단어 테스트 답안]";
  assert.equal(answerLabel(body), "단어 테스트 답안");
  assert.equal(answerLabel("RC\n1. 문제집 5p"), null);
  assert.deepEqual(homeworkSections(body)[0].items[0].notes, ["모두 암기 후 22p 테스트보고 채점"]);
});

test("숙제 사진 장수 = '제출하기' 줄 수 (3~8장, 단과는 자기 과목만) · 시작반 교재 위치 문구", () => {
  const body = "RC\n1. 오답노트\n▶ 사진 찍어 제출하기\n2. 문제집\n▶ 제출하기\n3. 단어\n▶ 제출하기\n4. 복습\n▶ 제출하기\nLC\n1. 해석\n▶ 제출하기";
  assert.equal(photoLimit([body], "all"), 5); // 날마다 최대 5장으로 통일
  assert.equal(photoLimit([body], "lc"), 5);
  assert.equal(photoLimit([], "all"), 5);
  assert.equal(fixBookNames("start", "(본 교재 뒷편에 오답노트 있습니다-!)\n(본 교재 뒷편에 있습니다-!)"), "(개념집 뒷편에 오답노트 있습니다-!)\n(RC 교재 뒷편에 있습니다-!)");
  assert.equal(fixBookNames("start", "(RC 본 교재 뒷편에 있습니다-!)"), "(RC 교재 뒷편에 있습니다-!)");
  assert.equal(fixBookNames("solve", "(본 교재 뒷편에 있습니다-!)"), "(본 교재 뒷편에 있습니다-!)");
});

test("단어 테스트 답안 번호: '단어일기 DAY n' 항목에 테스트가 있을 때만", () => {
  assert.equal(vocaTestNo("RC\n4. 단어일기 DAY 3\n모두 암기 후 22p 테스트 보고 채점"), 3);
  assert.equal(vocaTestNo("RC\n4. 단어일기 DAY 2\n모두 암기해오기"), null); // 테스트가 없는 날
  assert.equal(vocaTestNo("RC\n4. 단어일기 DAY 12\n암기\n\n[단어 테스트 답안]"), 12);
  assert.equal(vocaTestNo("RC\n1. 문제집 5p"), null);
});

import { naverAppUrl, naverLoginUrl } from "@/lib/naverApp";
test("답안 확인: 네이버 주소는 휴대폰에서 네이버 앱으로 (다른 주소 · 컴퓨터는 그대로)", () => {
  const url = "https://blog.naver.com/vella_toeic/1234";
  assert.ok(naverAppUrl(url, "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)")!.startsWith("naversearchapp://inappbrowser?url=https%3A%2F%2Fblog.naver.com"));
  const android = naverAppUrl(url, "Mozilla/5.0 (Linux; Android 14)")!;
  assert.ok(android.startsWith("intent://inappbrowser?url=") && android.includes("package=com.nhn.android.search") && android.includes("S.browser_fallback_url=https%3A%2F%2Fnid.naver.com"));
  assert.equal(naverLoginUrl(url), "https://nid.naver.com/nidlogin.login?mode=form&url=https%3A%2F%2Fblog.naver.com%2Fvella_toeic%2F1234");
  assert.equal(naverLoginUrl("https://example.com/"), null);
  assert.equal(naverAppUrl(url, "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)"), null);
  assert.equal(naverAppUrl("https://example.com/naver.com/", "Mozilla/5.0 (iPhone)"), null);
});

import { cleanPicks, requestItems, tallyRequests } from "@/lib/homeworkFormat";
test("풀이 듣고 싶은 문제: 숙제 글의 '○번만 풀기'에서 번호를 뽑고, 번호별 인원을 세요", () => {
  const body = "LC\n1. 15-17p 해석하기\n음원 듣기\nRC\n1. 개념집 13-15p 복습\n암기\n2. 문제집 11p\n1-18번만 풀기\n3. 문제집 38p\n10 11 13 14 16 18 19 20번만 풀기\n4. 문제집 TEST 23 풀기";
  const items = requestItems(body, "all");
  assert.deepEqual(items.map((x) => x.key), ["문제집 11p", "문제집 38p"]);
  assert.equal(items[0].nos.length, 18);
  assert.deepEqual(items[1].nos, [10, 11, 13, 14, 16, 18, 19, 20]);
  assert.deepEqual(requestItems("RC\n2. 문제집 38p\nACTUAL TEST 1\n1, 3, 4, 5번만 풀기", "all")[0].nos, [1, 3, 4, 5]);
  assert.equal(requestItems(body, "lc").length, 0); // LC 단과에게는 RC 번호가 안 보여요
  assert.deepEqual(cleanPicks(items, { "문제집 11p": [3, 99, 7], "없는 항목": [1], "문제집 38p": "x" }), { "문제집 11p": [3, 7] });
  const t = tallyRequests(items, [{ "문제집 11p": [3, 7] }, { "문제집 11p": [7] }, { "문제집 38p": [10] }]);
  assert.deepEqual(t[0].rows, [{ no: 3, count: 1 }, { no: 7, count: 2 }]);
  assert.equal(t[0].people, 2);
});

import { singleLc, homeworkSections as hwSecs } from "@/lib/homeworkFormat";
test("속성반: 두 반 글의 LC 숙제는 한 번만 (첫 글에 남기고 나머지 글에서는 빼요)", () => {
  const start = "LC\n\n1. 22p\n단어 암기\n\nRC\n\n1. 개념집 20p 복습";
  const solve = "LC\n\n1. 22p\n단어 암기\n\nRC\n\n1. 문제집 + 2회독\n\n2. 단어일기 DAY 5";
  const [a, b] = singleLc([start, solve]);
  assert.equal(a, start);
  assert.deepEqual(hwSecs(b).map((x) => x.subject), ["RC"]);
  assert.equal(hwSecs(b)[0].items.length, 2);
  // LC가 뒤에 있어도, 한 글에만 있어도 그대로
  assert.deepEqual(hwSecs(singleLc(["RC\n1. a\n\nLC\n1. b", "RC\n1. c\n\nLC\n1. b"])[1]).map((x) => x.subject), ["RC"]);
  assert.deepEqual(singleLc(["RC\n1. a", solve]), ["RC\n1. a", solve]);
});

test("숙제 사진 돌리기: 코멘트 핀도 사진과 같은 방향으로 돌아가요", async () => {
  const { turnPoint } = await import("@/lib/db");
  const near = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.y - b.y) < 1e-9;
  // 왼쪽 위 근처 핀은 오른쪽으로 돌리면 오른쪽 위로, 왼쪽으로 돌리면 왼쪽 아래로
  assert.ok(near(turnPoint(0.1, 0.2, 1), { x: 0.8, y: 0.1 }));
  assert.ok(near(turnPoint(0.1, 0.2, -1), { x: 0.2, y: 0.9 }));
  // 오른쪽 → 왼쪽은 제자리, 네 번 돌리면 제자리
  const back = turnPoint(...(Object.values(turnPoint(0.3, 0.7, 1)) as [number, number]), -1);
  assert.ok(near(back, { x: 0.3, y: 0.7 }));
  let p = { x: 0.3, y: 0.7 };
  for (let i = 0; i < 4; i++) p = turnPoint(p.x, p.y, 1);
  assert.ok(near(p, { x: 0.3, y: 0.7 }));
});

test("이름 붙은 답안 표: '[전치사 2 답안]' 줄의 이름만 뽑고, '[단어 테스트 답안]'은 빼요", async () => {
  const { answerSetName, answerSetCourse } = await import("../lib/homeworkFormat");
  assert.equal(answerSetName("RC\n\n1. 개념집 36p\n[전치사 2 답안]\n"), "전치사 2");
  assert.equal(answerSetName("RC\n\n1. 단어일기 DAY 3\n[단어 테스트 답안]"), null);
  assert.equal(answerSetName("RC\n\n1. 문제집 27p"), null);
  assert.equal(answerSetCourse("전치사 2"), "set:전치사 2");
});
