// 유튜브 방송 자동 연결 규칙 (2026-12-22 Vella): 방송이 켜진 시각으로 수업 칸을 정하고, 같은 방송을 두 번 올리지 않아요.
import { test } from "node:test";
import assert from "node:assert/strict";
import { currentWindow, planAuto, rowForStart } from "@/lib/liveAuto";
import { boardRows } from "@/lib/lectureBoard";
import { liveLinkFor } from "@/lib/access";

const VAC = boardRows("2027-01");
const at = (hhmm: string, day = "2027-01-05") => new Date(`${day}T${hhmm}:00+09:00`).toISOString();
const no = () => 2;

test("켠 시각 → 수업 칸: 일찍(9:50) · 제때 · 늦게(11:30, 12:40) 켜도 맞는 칸", () => {
  assert.equal(rowForStart(VAC, "09:50")?.id, "am-start-rc");
  assert.equal(rowForStart(VAC, "10:10")?.id, "am-start-rc");
  assert.equal(rowForStart(VAC, "11:00")?.id, "am-lc");
  assert.equal(rowForStart(VAC, "11:30")?.id, "am-lc");
  assert.equal(rowForStart(VAC, "12:20")?.id, "am-solve-rc");
  assert.equal(rowForStart(VAC, "12:40")?.id, "am-solve-rc");
  assert.equal(rowForStart(VAC, "14:00")?.id, "af-start-rc");
  assert.equal(rowForStart(VAC, "15:10")?.id, "af-lc");
  assert.equal(rowForStart(VAC, "16:20")?.id, "af-solve-rc");
  assert.equal(rowForStart(VAC, "18:30")?.id, "pm-start-rc");
  assert.equal(rowForStart(VAC, "19:40")?.id, "pm-lc");
  assert.equal(rowForStart(VAC, "08:00"), null); // 수업 전 시험 방송
  assert.equal(rowForStart(VAC, "13:30"), null); // 점심 시간
  assert.equal(rowForStart(VAC, "21:30"), null); // 수업이 다 끝난 뒤
});

test("앞 수업이 11:10을 넘겨도, 켜져 있는 RC 방송이 LC 링크로 또 올라가지 않아요", () => {
  const rc = { id: "RC1", start: at("10:02"), privacy: "unlisted" };
  // 10:05 확인: RC 칸에 올림
  const first = planAuto(VAC, [rc], "2027-01-05", [], no);
  assert.deepEqual(first.map((p) => [p.row.id, p.cast.id]), [["am-start-rc", "RC1"]]);
  const have = [{ youtube_id: "RC1", course: "start", part: "rc", slot: "am" }];
  // 11:15 확인: RC 방송이 아직 켜져 있어요 → 아무것도 안 올림 (LC 칸은 비어 있음)
  assert.deepEqual(planAuto(VAC, [rc], "2027-01-05", have, no), []);
  assert.deepEqual(currentWindow(VAC, "11:15", have), { row: VAC[1], registered: false });
  // 11:25 LC 방송을 새로 켬 → LC 칸에만 올림 (시작반 + 문풀반)
  const lc = { id: "LC1", start: at("11:25"), privacy: "unlisted" };
  const second = planAuto(VAC, [rc, lc], "2027-01-05", have, no);
  assert.deepEqual(second.map((p) => [p.row.id, p.cast.id, p.row.courses.join("+")]), [["am-lc", "LC1", "start+solve"]]);
  assert.match(second[0].title, /LC 공통 · 오전반$/);
});

test("어제 방송 · 비공개 방송 · 수업 칸 밖 방송은 안 올리고, 수업 중 다시 켠 방송은 '(이어서)'로", () => {
  assert.deepEqual(planAuto(VAC, [{ id: "OLD", start: at("10:00", "2027-01-04"), privacy: "unlisted" }], "2027-01-05", [], no), []);
  assert.deepEqual(planAuto(VAC, [{ id: "PRV", start: at("10:00"), privacy: "private" }], "2027-01-05", [], no), []);
  assert.deepEqual(planAuto(VAC, [{ id: "LUNCH", start: at("13:40"), privacy: "unlisted" }], "2027-01-05", [], no), []);
  const have = [{ youtube_id: "RC1", course: "start", part: "rc", slot: "am" }];
  const again = planAuto(VAC, [{ id: "RC2", start: at("10:35"), privacy: "unlisted" }], "2027-01-05", have, no);
  assert.equal(again.length, 1);
  assert.match(again[0].title, /\(이어서\)$/);
  // 저녁 LC는 시작반에만
  const pm = planAuto(VAC, [{ id: "PM", start: at("19:45"), privacy: "public" }], "2027-01-05", [], no);
  assert.deepEqual(pm[0].row.courses, ["start"]);
});

test("라이브 입장은 당일 방송만: 오늘 강의가 없으면 어제 강의로 보내지 않아요", () => {
  const a = { id: "a1", cohort: "2027-01", course: "solve", track: "all", status: "paid" } as never;
  const mk = (id: string, part: string, day: string) => ({ id, cohort: "2027-01", course: "solve", part, slot: "am", title: id, youtube_id: id, created_at: `${day}T03:00:00Z`, class_day: day }) as never;
  const lectures = [mk("y-rc", "rc", "2027-01-04"), mk("y-lc", "lc", "2027-01-04")];
  assert.equal(liveLinkFor(a, lectures, "am", undefined, "2027-01-05"), null);
  assert.equal(liveLinkFor(a, [...lectures, mk("t-lc", "lc", "2027-01-05")], "am", undefined, "2027-01-05")?.youtube_id, "t-lc");
});
