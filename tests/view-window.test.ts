// 강의·특강 열람 기간 · 종강일 연장 공지 테스트
import { test } from "node:test";
import assert from "node:assert/strict";
import { defaultExtend, extendOff, extendPatch, extendedUntil, courseEndPopupOpen, viewOpen, viewPhase, viewUntil, viewableCohorts } from "@/lib/viewWindow";
import { courseEndNotices } from "@/lib/courseEndPopups";
import { canSeeSpecialMaterials } from "@/lib/special";
import { cohortUntil, studentEnd } from "@/lib/viewWindowServer";
import { createApplication, getApplication, isPreview } from "@/lib/db";
import { hashPin } from "@/lib/auth";

test("임시 저장소에서만 실행돼요", () => assert.equal(isPreview, true));

test("열람 마감일: 다음 달 첫 수업일 전날, 다음 달 수업일이 없으면 마지막 수업일 + 7일", () => {
  assert.equal(viewUntil("2026-11-02", ["2026-10-29"]), "2026-11-01");
  assert.equal(viewUntil(null, ["2026-10-27", "2026-10-29"]), "2026-11-05");
});

test("10월 기수 실제 마감일 = 11/1 (11/2 개강 전날)", async () => {
  assert.equal(await cohortUntil("2026-10"), "2026-11-01");
});

test("종강일: 종합반 10/29, 격일반은 8회차(월수 10/28 · 화목 10/29)", async () => {
  const mk = async (track: "all" | "alt_mw" | "alt_tt") => {
    const id = await createApplication({
      cohort: "2026-10", kind: "onsite", course: "start", track, continuing: false, slot: "am", pickup_date: null, pickup_time: null,
      books: [], pickup: "classroom", name: `종강${track}`, phone: null, depositor: "x", address: null, amount: 0, pin_hash: hashPin("1234"),
    });
    return studentEnd((await getApplication(id))!);
  };
  assert.equal(await mk("all"), "2026-10-29");
  const mw = await mk("alt_mw"), tt = await mk("alt_tt");
  assert.ok(mw <= "2026-10-29" && tt <= "2026-10-29", `${mw} ${tt}`);
});

test("마감 전날·당일·다음 날", () => {
  assert.equal(viewOpen("2026-11-01", "2026-10-31"), true);
  assert.equal(viewOpen("2026-11-01", "2026-11-01"), true);
  assert.equal(viewOpen("2026-11-01", "2026-11-02"), false);
});

test("안내 단계: 종강일 전·당일 → 종강일까지 / 다음 날 ~ 마감일 → 연장 / 그 뒤 → 끝", () => {
  assert.equal(viewPhase("2026-10-29", "2026-11-01", "2026-10-28"), "before");
  assert.equal(viewPhase("2026-10-29", "2026-11-01", "2026-10-29"), "endDay");
  assert.equal(viewPhase("2026-10-29", "2026-11-01", "2026-10-30"), "extended");
  assert.equal(viewPhase("2026-10-29", "2026-11-01", "2026-11-01"), "extended");
  assert.equal(viewPhase("2026-10-29", "2026-11-01", "2026-11-02"), "closed");
});

test("종강일 팝업: 종강일 당일 ~ 마감일, 격일반 종강일 기준", () => {
  assert.equal(courseEndPopupOpen("2026-10-29", "2026-11-01", "2026-10-28"), false);
  assert.equal(courseEndPopupOpen("2026-10-29", "2026-11-01", "2026-10-29"), true);
  assert.equal(courseEndPopupOpen("2026-10-28", "2026-11-01", "2026-10-28"), true); // 격일 월수 8회차
  assert.equal(courseEndPopupOpen("2026-10-29", "2026-11-01", "2026-11-02"), false);
});

test("종강일 팝업 문구: 다음 달 신청이 없으면 신청 버튼, 있으면 없음", () => {
  const base = { cohort: "2026-10", end: "2026-10-29", until: "2026-11-01", kind: "online" as const };
  const [no] = courseEndNotices([{ ...base, hasNext: false }], "2026-10-30");
  assert.equal(no.title, "연장권 · 10월 강의를 11/1(일)까지 볼 수 있어요");
  assert.equal(no.link_label, "11월 수강 신청하기");
  assert.equal(no.link_url, "/guide/online");
  const [yes] = courseEndNotices([{ ...base, hasNext: true }], "2026-10-30");
  assert.equal(yes.link_url, null);
  assert.equal(yes.sections.length, 0);
  assert.equal(yes.id, "course-end:2026-10"); // 기수별 확인 기록
});

test("특강은 열람 기간과 상관없이 실시간으로만 (다음 날부터 닫힘)", () => {
  const online = { mode: "online" as const, deposit: null };
  assert.equal(canSeeSpecialMaterials(online, "2026-10-23", "2026-10-23"), true);
  assert.equal(canSeeSpecialMaterials(online, "2026-10-23", "2026-10-24"), false);
});

test("강의실 강의 기수: 열람 가능한 신청 기수만 (종강 후 다음 달 개강 전날까지 포함)", () => {
  const apps = [{ id: "sep", cohort: "2026-09" }, { id: "oct", cohort: "2026-10" }, { id: "nov", cohort: "2026-11" }, { id: "nov2", cohort: "2026-11" }];
  const w = new Map([["sep", { until: "2026-10-04" }], ["oct", { until: "2026-11-01" }], ["nov", { until: "2026-12-06" }], ["nov2", { until: "2026-12-06" }]]);
  // 10/30 종강 뒤 연장 기간: 10월 기수도 읽어요 (9월은 끝남)
  assert.deepEqual(viewableCohorts(apps, w, "2026-10-30"), ["2026-10", "2026-11"]);
  // 마감일 당일까지 포함
  assert.deepEqual(viewableCohorts(apps, w, "2026-11-01"), ["2026-10", "2026-11"]);
  // 다음 달 개강일부터 지난 기수는 빼요
  assert.deepEqual(viewableCohorts(apps, w, "2026-11-02"), ["2026-11"]);
  // 마감일을 모르면 닫힌 것으로 (강의실 viewable과 같은 규칙)
  assert.deepEqual(viewableCohorts([{ id: "x", cohort: "2026-11" }], new Map(), "2026-11-02"), []);
  // 계산 실패 시 강의실은 모두 열어 둬요 (9999-12-31)
  assert.deepEqual(viewableCohorts(apps, new Map(apps.map((a) => [a.id, { until: "9999-12-31" }])), "2026-11-13"), ["2026-09", "2026-10", "2026-11"]);
});

test("열람 연장권: 학생별 날짜가 기수 마감일보다 늦을 때만 늦춰요", () => {
  assert.equal(extendedUntil("2027-01-03", "2027-01-21"), "2027-01-21");
  assert.equal(extendedUntil("2027-01-03", null), "2027-01-03");
  assert.equal(extendedUntil("2027-01-03", "2026-12-30"), "2027-01-03"); // 더 이른 날짜로 줄이지 않아요
  assert.equal(extendedUntil("2027-01-03", "엉뚱한 값"), "2027-01-03");
  // 연장권 학생은 1/21까지 열리고 1/22에 닫혀요, 다른 학생은 1/4에 닫혀요
  assert.equal(viewOpen(extendedUntil("2027-01-03", "2027-01-21"), "2027-01-21"), true);
  assert.equal(viewOpen(extendedUntil("2027-01-03", "2027-01-21"), "2027-01-22"), false);
  assert.equal(viewOpen(extendedUntil("2027-01-03", undefined), "2027-01-04"), false);
});

test("강의는 종강일까지만: 연장 안내 팝업은 연장권 학생에게만", async () => {
  const { lectureUntil } = await import("@/lib/viewWindow");
  assert.equal(lectureUntil(["2026-12-23", "2026-12-24", ""], "2027-01-03"), "2026-12-24"); // 모든 반 중 가장 늦은 종강일
  assert.equal(lectureUntil([], "2027-01-03"), "2027-01-03"); // 수업일을 모르면 예전 계산값
  const base = { cohort: "2026-12", end: "2026-12-24", kind: "online" as const, hasNext: false };
  // 연장권 없음: 종강일에도 그 뒤에도 '열어 둘게요' 팝업이 없어요
  assert.equal(courseEndNotices([{ ...base, until: "2026-12-24" }], "2026-12-24").length, 0);
  assert.equal(viewOpen("2026-12-24", "2026-12-24"), true);
  assert.equal(viewOpen("2026-12-24", "2026-12-25"), false);
  // 연장권: 1/21까지 안내
  const [n] = courseEndNotices([{ ...base, until: "2027-01-21" }], "2026-12-26");
  assert.equal(n.title, "연장권 · 12월 강의를 1/21(목)까지 볼 수 있어요");
  assert.equal(courseEndNotices([{ ...base, until: "2027-01-21" }], "2027-01-22").length, 0);
});

test("관리자 연장권 주기: 종강일 + 4주 기본, 종강일보다 뒤 날짜만, 음원도 같은 날짜로, 빼면 되돌려요", () => {
  assert.equal(defaultExtend("2026-12-24"), "2027-01-21");
  assert.equal(extendPatch({}, "2026-12-24", "2026-12-24"), null);
  assert.equal(extendPatch({}, "2026-12-24", "이상한값"), null);
  assert.equal(extendPatch({}, "2026-12-24", "2036-01-01"), null);
  const on = { view_extended_until: "2027-01-21", audio_extended_until: "2027-01-21" };
  assert.deepEqual(extendPatch({}, "2026-12-24", "2027-01-21"), on);
  assert.deepEqual(extendPatch(on, "2026-12-24", "2027-01-10"), { view_extended_until: "2027-01-10", audio_extended_until: "2027-01-10" });
  // 음원만 따로 더 늦게 열어 준 학생은 그 날짜를 지켜요
  assert.deepEqual(extendPatch({ audio_extended_until: "2027-02-01" }, "2026-12-24", "2027-01-21"), { view_extended_until: "2027-01-21", audio_extended_until: "2027-02-01" });
  assert.deepEqual(extendOff(on), { view_extended_until: null, audio_extended_until: null });
  assert.deepEqual(extendOff({ view_extended_until: "2027-01-21", audio_extended_until: "2027-02-01" }), { view_extended_until: null });
});
