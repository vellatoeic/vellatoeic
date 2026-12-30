// 운영 자동화 + 중간 등록 시나리오 테스트 (임시 저장소에서만)
import { test } from "node:test";
import assert from "node:assert/strict";
import { secondWeekLastDay, signupMonthsFor } from "@/lib/signupMonths";
import { audioWindowFor, studentAudioWindow } from "@/lib/audio";
import { studentEnd } from "@/lib/viewWindowServer";
import { liveFor, popupNotices, readKey, type Notice } from "@/lib/notices";
import { createApplication, getApplication, isPreview, updateApplication } from "@/lib/db";
import { hashPin } from "@/lib/auth";
import { studentTests } from "@/lib/dailyTests";
import { monthlyChecklist, targetCohort } from "@/lib/monthlyChecklist";

test("임시 저장소에서만 실행돼요", () => assert.equal(isPreview, true));

// 10월 시작반 종합: 10/5 개천절 대체, 10/9 한글날 → 1주차 10/6~8, 2주차 10/12~15
const oct = ["2026-10-06", "2026-10-07", "2026-10-08", "2026-10-12", "2026-10-13", "2026-10-14", "2026-10-15", "2026-10-19", "2026-10-29"];
const nov = ["2026-11-02", "2026-11-26"];

// ── A) 신청서 수강 월 ──
test("A: 2주차 마지막 수업일 = 10/15", () => assert.equal(secondWeekLastDay(oct), "2026-10-15"));

test("A: 10/9 신청서 → 이번 달(10월)만", () => {
  assert.deepEqual(signupMonthsFor("2026-10-09", oct, nov).map((m) => m.cohort), ["2026-10"]);
});

test("A: 10/15 → 10월·11월 둘 다 (기간 표시 포함)", () => {
  const m = signupMonthsFor("2026-10-15", oct, nov);
  assert.deepEqual(m.map((x) => x.cohort), ["2026-10", "2026-11"]);
  assert.equal(m[1].label, "11월 수업");
  assert.equal(m[1].range, "11/2~11/26");
});

test("A: 10/16 (중간 등록 마감 후) → 다음 달만", () => {
  assert.deepEqual(signupMonthsFor("2026-10-16", oct, nov).map((m) => m.cohort), ["2026-11"]);
});

test("A: 월초 개강 전(11/1) → 이번 달(11월)만, 다음 달은 15일부터", () => {
  assert.deepEqual(signupMonthsFor("2026-11-01", ["2026-11-02", "2026-11-03", "2026-11-09", "2026-11-12"], []).map((m) => m.cohort), ["2026-11"]);
});

// ── C) LC 음원 기간: max(첫 수업일, 납부일) ~ 학생 반 종강일 (종강 7일 전 이후 납부는 최소 7일) ──
test("C: 개강 전에 납부하면 반 첫 수업일부터 종강일까지", () => {
  assert.deepEqual(audioWindowFor("2026-11-02", "2026-11-26", "2026-10-28T05:00:00Z", null), { start: "2026-11-02", end: "2026-11-26" });
});

test("C: 중간 등록생은 납부 확인일부터 종강일까지", () => {
  assert.deepEqual(audioWindowFor("2026-11-02", "2026-11-26", "2026-11-10T05:00:00Z", null), { start: "2026-11-10", end: "2026-11-26" });
});

test("C: 종강 7일 전 이후 납부하면 납부일부터 최소 7일 보장", () => {
  // 종강 11/26, 11/19 납부 → 11/19~11/26 (종강일이 더 늦어서 그대로 8일)
  assert.deepEqual(audioWindowFor("2026-11-02", "2026-11-26", "2026-11-19T05:00:00Z", null), { start: "2026-11-19", end: "2026-11-26" });
  // 11/23 납부 → 11/23~11/29 (7일 보장)
  assert.deepEqual(audioWindowFor("2026-11-02", "2026-11-26", "2026-11-23T05:00:00Z", null), { start: "2026-11-23", end: "2026-11-29" });
  // 한국 시간 기준: 11/22 23:30(KST) 납부 = 11/22
  assert.equal(audioWindowFor("2026-11-02", "2026-11-26", "2026-11-22T14:30:00Z", null).end, "2026-11-28");
});

test("C: [음원 7일 다시 열기]는 더 늦은 날짜가 우선", () => {
  assert.equal(audioWindowFor("2026-11-02", "2026-11-26", null, "2026-12-03").end, "2026-12-03");
  assert.equal(audioWindowFor("2026-11-02", "2026-11-26", null, "2026-11-20").end, "2026-11-26"); // 종강일보다 빠르면 그대로
  assert.equal(audioWindowFor("2026-11-02", "2026-11-26", "2026-11-25T05:00:00Z", "2026-11-28").end, "2026-12-01"); // 7일 보장이 더 늦음
});

test("C: 실제 반 수업일 기준 — 종합반 11/26, 격일반은 8회차 종강일", async () => {
  const mk = async (track: "all" | "alt_mw" | "alt_tt") => {
    const id = await createApplication({
      cohort: "2026-11", kind: "online", course: "start", track, continuing: false, slot: "pm", pickup_date: null, pickup_time: null,
      books: ["lc1"], pickup: "delivery", name: `음원${track}`, phone: null, depositor: "x", address: null, amount: 0, pin_hash: hashPin("1234"),
    });
    const a = (await getApplication(id))!;
    return { w: (await studentAudioWindow(a))!, end: await studentEnd(a) };
  };
  const all = await mk("all"), mw = await mk("alt_mw"), tt = await mk("alt_tt");
  assert.deepEqual(all.w, { start: "2026-11-02", end: "2026-11-26" });
  assert.equal(mw.w.end, mw.end); // 격일반 = 학생 반 종강일(8회차)
  assert.equal(tt.w.end, tt.end);
  assert.ok(mw.w.end < "2026-11-26" || tt.w.end <= "2026-11-26", `${mw.w.end} ${tt.w.end}`);
});

// ── D) 매달 반복 공지 ──
const repeatNotice: Notice = {
  id: "n1", title: "첫 주 안내", to_label: "", lead: "", sections: [], link_label: null, link_url: null, targets: [],
  starts_on: "2026-10-01", ends_on: "2099-12-31", popup: true, pinned: false, repeat_monthly: true, repeat_days: 7, created_at: "2026-10-01T00:00:00Z",
};
const tt = { course: "start" as const, track: "alt_tt" as const, kind: "onsite" as const, slot: "am" as const };

test("D: 화목반은 화요일 개강일부터 7일 동안", () => {
  const s = [{ ...tt, cohort: "2026-10", start: "2026-10-06" }];
  assert.equal(liveFor(repeatNotice, s, "2026-10-05"), false);
  assert.equal(liveFor(repeatNotice, s, "2026-10-06"), true);
  assert.equal(liveFor(repeatNotice, s, "2026-10-12"), true);
  assert.equal(liveFor(repeatNotice, s, "2026-10-13"), false);
});

test("D: 10월에 확인했어도 11월 개강하면 다시 떠요", () => {
  const read = new Set([readKey(repeatNotice, "2026-10")]);
  assert.equal(popupNotices([repeatNotice], [{ ...tt, cohort: "2026-10", start: "2026-10-06" }], read, "2026-10-07").length, 0);
  assert.equal(popupNotices([repeatNotice], [{ ...tt, cohort: "2026-11", start: "2026-11-03" }], read, "2026-11-03").length, 1);
});

test("D: 중간 등록생은 신청 후 첫 수업일부터 n일", () => {
  assert.equal(liveFor(repeatNotice, [{ ...tt, cohort: "2026-10", start: "2026-10-13" }], "2026-10-19"), true);
});

// ── H) 중간 등록생: 신청 전 테스트는 밀린 테스트에 안 나와요 ──
test("H: 10/9 신청한 문풀반 학생의 밀린 테스트는 10/12 이후만", async () => {
  const id = await createApplication({
    cohort: "2026-10", kind: "onsite", course: "solve", track: "all", continuing: false, slot: "am", pickup_date: null, pickup_time: null,
    books: ["solve_rc2", "lc2"], pickup: "classroom", name: "중간등록", phone: null, depositor: "중간등록", address: null, amount: 20000, pin_hash: hashPin("1234"),
  });
  await updateApplication(id, { status: "paid" });
  const app = (await getApplication(id))!;
  app.created_at = "2026-10-09T03:00:00Z";
  const { missed } = await studentTests(app, "2026-10-14");
  assert.ok(missed.length > 0);
  assert.ok(missed.every((t) => t.day >= "2026-10-12"), missed.map((t) => t.day).join(","));
  // 납부 확인 시각이 남아요 (음원 기간 시작)
  assert.ok(app.paid_at);
});

// ── B) 이번 달 할 일 ──
test("B: 개강 후에는 다음 달, 개강 전(월초)에는 이번 달을 준비해요", async () => {
  assert.equal(await targetCohort("2026-10-27"), "2026-11");
  assert.equal(await targetCohort("2026-11-01"), "2026-11");
});

test("B: 날짜가 안 된 항목은 회색 '○일부터'", async () => {
  const { items } = await monthlyChecklist("2026-10-10");
  const audio = items.find((i) => i.key === "audio")!;
  assert.equal(audio.state, "later");
  assert.equal(audio.from, "2026-10-26"); // 11/2 개강 7일 전
  assert.equal(items.find((i) => i.key === "special")!.state, "later"); // 20일부터
  const later = await monthlyChecklist("2026-10-27");
  assert.equal(later.items.find((i) => i.key === "audio")!.state, "todo");
});

// ── 반복 공지: 기기(브라우저) 기록도 기수마다 따로 ──
import { seenStorageKey } from "@/lib/notices";

test("D: 지난 기수에 확인한 반복 공지는 이번 기수에 기기에서도 다시 떠요", () => {
  const octKey = seenStorageKey(repeatNotice, "2026-10");
  const novKey = seenStorageKey(repeatNotice, "2026-11");
  assert.notEqual(octKey, novKey);
  assert.equal(novKey, "vella-notice-seen:n1:2026-11");
  // 기기에 10월 기록만 있으면 11월 열쇠는 비어 있어 다시 떠요 (팝업·🔔 같은 규칙)
  const stored = new Set([octKey]);
  assert.equal(stored.has(novKey), false);
  // 일반 공지는 기수와 상관없이 한 번만
  const normal = { ...repeatNotice, id: "n2", repeat_monthly: false };
  assert.equal(seenStorageKey(normal, "2026-10"), seenStorageKey(normal, "2026-11"));
  assert.equal(seenStorageKey(normal), "vella-notice-seen:n2");
});

test("모집 기수: 정해 둔 달의 수업이 끝나면 저절로 다음 달로", async () => {
  const { advanceRecruit } = await import("@/lib/signupMonthsServer");
  const { scheduleDays } = await import("@/lib/classCalendar");
  const last = (await Promise.all((["start-all", "solve-all", "start-mw", "start-tt", "solve-mw", "solve-tt", "intensive-all"] as const).map((k) => scheduleDays("2026-10", k)))).flat().sort().at(-1)!;
  assert.equal(await advanceRecruit("2026-10", last), "2026-10");
  assert.equal(await advanceRecruit("2026-10", "2026-11-01"), "2026-11");
  assert.equal(await advanceRecruit("2026-12", "2026-11-20"), "2026-12"); // 미리 정해 둔 다음 달은 그대로
});

test("LC 음원 자동 이어짐: 같은 교재의 가장 최근 달만 이어지고, 정리할 때 남겨요 (2026-12-31 Vella)", async () => {
  const { latestFiles, keepForNext, carryAudios } = await import("@/lib/audio");
  const { createAudioFile, listAudios, deleteAudios } = await import("@/lib/db");
  const add = (cohort: string, book: "lc1" | "lc2", title: string) => createAudioFile({ cohort, book, title, storage_path: `audio/${cohort}/${title}.zip`, file_name: `${title}.zip`, size_bytes: 1, sort_order: 1 });
  await add("2031-01", "lc1", "one"); await add("2031-02", "lc2", "two"); await add("2031-03", "lc1", "three");
  const all = (await listAudios()).filter((a) => a.cohort.startsWith("2031"));
  assert.deepEqual(latestFiles(all, "lc1").map((a) => a.title), ["three"]);
  assert.deepEqual([...keepForNext(all)].length, 2); // LC 1은 3월, LC 2는 2월 것만 남겨요
  const of = async (c: string) => (await listAudios(c)).map((a) => a.title);
  assert.equal(await carryAudios("2031-04-02"), 2); // 4월 ← 2월(LC 2), 5월 ← 3월(LC 1)
  assert.deepEqual(await of("2031-04"), ["two"]); assert.deepEqual(await of("2031-05"), ["three"]);
  assert.equal(await carryAudios("2031-04-03"), 0); // 두 번 이어지지 않아요
  await deleteAudios(await listAudios("2031-05"));
  assert.equal(await carryAudios("2031-04-04"), 0); // 쌤이 지운 달에는 다시 넣지 않아요
  await deleteAudios((await listAudios()).filter((a) => a.cohort.startsWith("2031")));
});
