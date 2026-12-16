// 자료실 자료 (SQL 109): 그 달 실제 수강생만 봐요
import { test } from "node:test";
import assert from "node:assert/strict";
import { canSeeFile, fileFor } from "@/lib/classFiles";

const win = new Map([["2026-12", { openAt: "2026-12-01T09:00:00+09:00", until: "2027-01-03" }], ["2027-01", { openAt: "2027-01-04T09:00:00+09:00", until: "2027-01-31" }]]);
const at = (d: string, h = 12) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const app = (cohort: string, course: string, status = "paid") => ({ cohort, course, status });
const all = { cohort: "2026-12", course: null };

test("납부 완료한 그 달 수강생만, 강의실이 열려 있는 동안", () => {
  assert.equal(canSeeFile([app("2026-12", "start")], all, win, "2026-12-16", at("2026-12-16")), true);
  assert.equal(canSeeFile([app("2026-12", "start", "pending")], all, win, "2026-12-16", at("2026-12-16")), false);
  assert.equal(canSeeFile([app("2026-12", "start", "refunded")], all, win, "2026-12-16", at("2026-12-16")), false);
  assert.equal(canSeeFile([], all, win, "2026-12-16", at("2026-12-16")), false);
});

test("졸업생(열람 마감 뒤)과 개강 전 예비수강생은 못 봐요", () => {
  assert.equal(canSeeFile([app("2026-12", "start")], all, win, "2027-01-03", at("2027-01-03")), true);
  assert.equal(canSeeFile([app("2026-12", "start")], all, win, "2027-01-04", at("2027-01-04")), false);
  const jan = { cohort: "2027-01", course: null };
  assert.equal(canSeeFile([app("2027-01", "solve")], jan, win, "2026-12-20", at("2026-12-20")), false);
  assert.equal(canSeeFile([app("2027-01", "solve")], jan, win, "2027-01-04", at("2027-01-04", 8)), false);
  assert.equal(canSeeFile([app("2027-01", "solve")], jan, win, "2027-01-04", at("2027-01-04", 9)), true);
  // 12월 학생은 1월 자료를 못 봐요
  assert.equal(canSeeFile([app("2026-12", "solve")], jan, win, "2027-01-02", at("2027-01-02")), false);
});

test("반 자료: 같은 반만, 속성반은 두 반 모두", () => {
  const start = { cohort: "2026-12", course: "start" };
  assert.equal(fileFor(app("2026-12", "start"), start), true);
  assert.equal(fileFor(app("2026-12", "solve"), start), false);
  assert.equal(fileFor(app("2026-12", "intensive"), start), true);
  assert.equal(fileFor(app("2026-12", "solve"), all), true);
});

test("직접 올리기 규칙: 파일 종류 · 크기 · 내려받는 이름 · 보관함 경로 (SQL 116)", async () => {
  const { uploadOk, downloadName, uploadPath, uploadPathOk, extOf, sizeLabel, UPLOAD_MAX } = await import("../lib/uploadRules");
  assert.equal(extOf("PART 1.MP3"), "mp3");
  assert.equal(uploadOk("PART 1.mp3", 5_000_000), true);
  assert.equal(uploadOk("자료.pdf", UPLOAD_MAX), true);
  assert.equal(uploadOk("자료.pdf", UPLOAD_MAX + 1), false);
  assert.equal(uploadOk("자료.pdf", 0), false);
  assert.equal(uploadOk("run.exe", 10), false);
  assert.equal(uploadOk("page.html", 10), false);
  assert.equal(uploadOk("이름없음", 10), false);
  assert.equal(downloadName("PART 1", "abc.mp3"), "PART 1.mp3");
  assert.equal(downloadName("정리 자료.pdf", "x.pdf"), "정리 자료.pdf");
  assert.equal(downloadName("a/b:c", "x.zip"), "a b c.zip");
  assert.equal(downloadName("", null), "자료");
  const p = uploadPath("files", "2027-01", "pdf", "0b9d6c1e-4f6e-4c57-9d5c-2f0c8f4f1a11");
  assert.equal(p, "files/2027-01/0b9d6c1e-4f6e-4c57-9d5c-2f0c8f4f1a11.pdf");
  assert.equal(uploadPathOk("files", "2027-01", p), true);
  // 다른 종류 · 다른 달 · 다른 폴더로 빠져나가는 경로는 받지 않아요
  assert.equal(uploadPathOk("audio", "2027-01", p), false);
  assert.equal(uploadPathOk("files", "2027-02", p), false);
  assert.equal(uploadPathOk("files", "2027-01", "files/2027-01/../../homework/x.jpg"), false);
  assert.equal(sizeLabel(157 * 1024), "157KB");
  assert.equal(sizeLabel(12.34 * 1024 * 1024), "12.3MB");
});
