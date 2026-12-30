// 학생에게 저절로 뜨는 안내: 안 낸 숙제 · 지난 수업 결석 (2026-12-02)
import { test } from "node:test";
import assert from "node:assert/strict";
import { missionHasChat, missionTotal } from "@/lib/config";
import { homeworkGap, longAbsence, studentNudges, studentPopups } from "@/lib/studentNudges";

const ALL = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-07", "2026-12-08"];
const set = (...d: string[]) => new Set(d);

test("숙제: 기한이 안 지난 숙제를 안 냈으면 알려요 (오늘까지 / 다음 수업일까지)", () => {
  // 12/2 수업 날 저녁: 12/1 숙제는 오늘(12/2)까지, 12/2 숙제는 12/3까지 → 급한 것 하나
  let n = studentNudges(ALL, set("2026-12-01", "2026-12-02"), set(), "2026-12-02");
  assert.deepEqual(n.map((x) => [x.kind, x.day, x.sub]), [["homework", "2026-12-01", "오늘까지 내면 별 스티커를 받아요"]]);
  // 12/1 숙제를 냈으면 12/2 숙제
  n = studentNudges(ALL, set("2026-12-01", "2026-12-02"), set("2026-12-01"), "2026-12-02");
  assert.equal(n[0].day, "2026-12-02");
  // 금요일(12/4) 숙제는 월요일(12/7)까지: 일요일에도 떠요
  n = studentNudges(ALL, set("2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"), set("2026-12-01", "2026-12-02", "2026-12-03"), "2026-12-06");
  assert.deepEqual([n[0].day, n[0].sub], ["2026-12-04", "12/7(월)까지 내면 별 스티커를 받아요"]);
  // 기한이 지난 숙제는 조르지 않아요
  n = studentNudges(ALL, set("2026-12-01", "2026-12-02", "2026-12-03"), set(), "2026-12-04");
  assert.deepEqual(n.filter((x) => x.kind === "homework").map((x) => x.day), ["2026-12-03"]);
});

test("결석: 가장 최근 지난 수업에 출석 기록이 없을 때만 (오늘 수업은 세지 않아요)", () => {
  let n = studentNudges(ALL, set("2026-12-01"), set("2026-12-01", "2026-12-02"), "2026-12-03");
  assert.deepEqual(n.filter((x) => x.kind === "absent").map((x) => x.day), ["2026-12-02"]);
  // 다음 수업에 나오면 사라져요
  n = studentNudges(ALL, set("2026-12-01", "2026-12-03"), set("2026-12-01", "2026-12-02", "2026-12-03"), "2026-12-04");
  assert.equal(n.some((x) => x.kind === "absent"), false);
  // 개강 첫날에는 아무것도 안 떠요 (첫 수업 숙제는 그날 확인)
  n = studentNudges(ALL, set(), set("2026-12-01"), "2026-12-01");
  assert.equal(n.length, 0);
});

test("마지막 수업일은 숙제가 없어요 · 수업 전이면 아무것도 없어요", () => {
  assert.equal(studentNudges(ALL, set(...ALL), set(...ALL.slice(0, 5)), "2026-12-08").length, 0);
  assert.equal(studentNudges(ALL, set(), set(), "2026-11-30").length, 0);
});

test("첫 수업 미션: 12월까지 3개, 단톡방은 학원 문자로 가서 1월에도 3개 (2026-12-31)", () => {
  assert.deepEqual(["2026-11", "2026-12", "2027-01", "2027-02"].map(missionTotal), [3, 3, 3, 3]);
  assert.equal(missionHasChat("2026-12"), false);
  assert.equal(missionHasChat("2027-01"), false);
});

// ── 팝업 (2026-12-08 Vella) ──
const DEC = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-14"];

test("결석 팝업: 마지막 출석 뒤 1주일이 넘어야 떠요", () => {
  // 12/1 출석 뒤 계속 결석: 12/8(7일째)은 아직, 12/9(8일째)부터
  assert.equal(longAbsence(DEC, set("2026-12-01"), "2026-12-08"), null);
  assert.deepEqual(longAbsence(DEC, set("2026-12-01"), "2026-12-09"), { since: "2026-12-01", missed: 5 });
  // 오늘 출석했으면 안 떠요 · 금요일 출석 뒤 다음 주 수요일은 아직 1주일 전
  assert.equal(longAbsence(DEC, set("2026-12-01", "2026-12-09"), "2026-12-09"), null);
  assert.equal(longAbsence(DEC, set("2026-12-04"), "2026-12-09"), null);
  // 한 번도 출석 안 함: 첫 수업일부터 1주일 · 중간 등록생(12/7 시작)은 12/14부터
  assert.deepEqual(longAbsence(DEC, set(), "2026-12-08"), { since: null, missed: 5 });
  assert.equal(longAbsence(DEC.slice(4), set(), "2026-12-10"), null);
  assert.deepEqual(longAbsence(DEC.slice(4), set(), "2026-12-14"), { since: null, missed: 4 });
});

test("숙제 팝업: 기한이 지난 숙제 최근 3개를 모두 안 냈을 때만", () => {
  // 12/8: 기한이 지난 숙제 = 12/2 · 12/3 · 12/4(월요일 12/7까지) (개강일 12/1 제외, 12/7 숙제는 오늘까지)
  assert.deepEqual(homeworkGap(DEC, set(), "2026-12-08", "2026-12-01"), ["2026-12-02", "2026-12-03", "2026-12-04"]);
  assert.equal(homeworkGap(DEC, set("2026-12-04"), "2026-12-08", "2026-12-01"), null);
  assert.equal(homeworkGap(DEC, set(), "2026-12-04", "2026-12-01"), null); // 아직 2개만 지남
  // 최근 것을 하나 내면 사라져요
  assert.equal(homeworkGap(DEC, set("2026-12-07"), "2026-12-09", "2026-12-01"), null);
});

test("환영 팝업: 개강일 뒤에 첫 수업을 듣는 학생에게만 · 미션은 필수 표시", () => {
  const base = { name: "지은", cohort: "2026-12", appId: "a1", opening: "2026-12-01", attended: set("2026-12-07", "2026-12-08"), homework: set("2026-12-07"), today: "2026-12-08" };
  // 개강일부터 들은 학생: 없음
  assert.deepEqual(studentPopups({ ...base, days: DEC, attended: set(...DEC), homework: set(...DEC), missionDone: false }), []);
  // 12/7 합류: 환영 팝업 (한 번만 = 날짜 없는 열쇠), 단톡방 링크 포함
  const [w] = studentPopups({ ...base, days: DEC.slice(4), missionDone: false, chat: { url: "https://open.kakao.com/x", code: "1208", month: 12 } });
  assert.equal(w.kind, "welcome");
  assert.equal(w.key, "vella-welcome-new:2026-12:a1");
  assert.equal(w.steps?.[0].must, true);
  assert.equal(w.chat?.code, "1208");
  // 미션을 다 했고 첫 수업 뒤 1주일이 지나면 안 떠요 · 미션을 안 했으면 계속
  assert.deepEqual(studentPopups({ ...base, days: DEC.slice(4), attended: set(...DEC), homework: set(...DEC), missionDone: true, today: "2026-12-16" }), []);
  assert.equal(studentPopups({ ...base, days: [...DEC.slice(4), "2026-12-24"], attended: set(...DEC), homework: set(...DEC), missionDone: false, today: "2026-12-16" })[0].kind, "welcome");
});

test("결석·숙제 팝업은 하루에 한 번 (날짜가 든 열쇠) · 제목은 이름 + 어디로..", () => {
  const p = studentPopups({ name: "지은", cohort: "2026-12", appId: "a1", days: DEC, opening: "2026-12-01", attended: set("2026-12-01"), homework: set(), missionDone: true, today: "2026-12-09" });
  assert.deepEqual(p.map((x) => [x.kind, x.key, x.title]), [["absent", "vella-absent-popup:2026-12-09", "지은님 어디로.."], ["homework", "vella-hw-popup:2026-12-09", "숙제가 3일째 비어 있어요!"]]);
  assert.match(p[0].body, /12\/1\(화\) 이후로 출석 기록이 없어요/);
});

test("종강 뒤에는 지난달 결석·숙제 안내와 팝업이 안 떠요 (연장권 학생 · 지난달 수강생)", () => {
  const after = "2027-01-05";
  assert.deepEqual(studentNudges(ALL, set(), set(), after), []);
  assert.deepEqual(studentPopups({ name: "길동", cohort: "2026-12", appId: "a", days: ALL, opening: ALL[0], attended: set(), homework: set(), missionDone: false, today: after }), []);
});
