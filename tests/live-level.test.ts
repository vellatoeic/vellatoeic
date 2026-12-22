// 전체 점검 (2026-12-22 Vella: 일정표 기준으로 반(레벨)에 맞게 라이브가 연결되는지 항상 확인)
// 모든 학생 종류(반 × 과정 × 시간대 × 현장/불라방) × 모든 수업 칸 × 날짜를 돌려, 규칙을 테스트 안에서 따로 계산한 답과 비교해요.
import { test } from "node:test";
import assert from "node:assert/strict";
import { covers, liveLinkFor } from "@/lib/access";
import { boardRows, targetsOf } from "@/lib/lectureBoard";
import { liveState } from "@/lib/live";
import { liveNos } from "@/lib/pushTargets";
import { planAuto } from "@/lib/liveAuto";
import { cohortSlots, slotsFor } from "@/lib/config";
import { canViewNow, openAtOf, viewUntil } from "@/lib/viewWindow";

const MONTHS = [
  { cohort: "2026-12", mw: "2026-12-21", tt: "2026-12-22" }, // 평달 시간표 (오전 · 저녁)
  { cohort: "2027-01", mw: "2027-01-04", tt: "2027-01-05" }, // 방학 시간표 (오전 · 오후 · 저녁)
];
const TRACKS: Record<string, string[]> = { start: ["all", "alt_mw", "alt_tt", "rc", "lc"], solve: ["all", "alt_mw", "alt_tt", "rc", "lc"], intensive: ["all"] };

test("반(레벨)에 맞는 라이브만: 학생 종류 × 수업 칸 × 날짜 전부", () => {
  let checked = 0, seen = 0;
  for (const m of MONTHS) {
    const rows = boardRows(m.cohort);
    for (const course of Object.keys(TRACKS)) for (const track of TRACKS[course]) for (const slot of cohortSlots(m.cohort)) for (const kind of ["onsite", "online"]) {
      const a = { id: `${course}-${track}-${slot}-${kind}`, cohort: m.cohort, course, track, slot, kind, status: "paid", student_no: "1", created_at: "2026-11-01T00:00:00Z" } as never as Parameters<typeof covers>[0];
      if (!slotsFor(m.cohort, a).includes(slot)) continue; // 그 달 그 반에 없는 시간대 (예: 1월 저녁 문풀반)
      const myDays = track === "alt_mw" ? [m.mw] : track === "alt_tt" ? [m.tt] : [m.mw, m.tt];
      for (const day of [m.mw, m.tt]) {
        let mineToday = 0;
        for (const row of rows) {
          const lectures = targetsOf(row).map((t, i) => ({ id: `${row.id}${i}`, cohort: m.cohort, ...t, title: "", youtube_id: `v-${row.id}`, created_at: `${day}T00:00:00Z`, class_day: day })) as never as Parameters<typeof covers>[1][];
          // 규칙을 따로 계산: 같은 반(속성반은 시작·문풀 모두) + 듣는 과목 + 격일반은 자기 날
          const courseOk = course === "intensive" || row.courses.includes(course as never);
          const partOk = track === "rc" ? row.part === "rc" : track === "lc" ? row.part === "lc" : true;
          const expected = courseOk && partOk && myDays.includes(day);
          const days = { [a.id]: myDays };
          const where = `${m.cohort} ${a.id} ${day} ${row.id}`;
          assert.equal(lectures.some((l) => covers(a, l, days)), expected, `볼 수 있는 강의: ${where}`);
          assert.equal(!!liveLinkFor(a, lectures, row.slot, days, day), expected, `라이브 링크: ${where}`);
          assert.equal(liveLinkFor(a, lectures, row.slot, days, "2000-01-01"), null, `다른 날 링크는 안 줌: ${where}`);
          assert.equal(liveNos([a], lectures, days).length === 1, expected && kind === "online" && slot === row.slot, `방송 알림: ${where}`);
          // 내 시간대 수업 칸이 시작할 때 라이브 버튼이 그 시간대로 열려 있어야 해요
          if (expected && slot === row.slot) {
            const st = liveState(a, myDays, Date.parse(`${day}T${row.from}:00+09:00`));
            assert.ok(st.open && st.slot === slot, `수업 시작 때 라이브 열림: ${where}`);
            mineToday++; seen++;
          }
          checked++;
        }
        // 내 수업일에는 내 시간대에 수업 칸이 하나는 있어야 하고, 내 수업일이 아니면 하나도 없어야 해요
        assert.equal(mineToday > 0, myDays.includes(day), `내 수업일의 내 수업 칸: ${m.cohort} ${a.id} ${day}`);
      }
    }
  }
  assert.ok(checked > 800 && seen > 100, `점검 수 ${checked} / ${seen}`);
});

test("입금 대기 · 환불 · 다른 달 학생은 어떤 수업 칸도 못 봐요", () => {
  for (const m of MONTHS) for (const row of boardRows(m.cohort)) {
    const lectures = targetsOf(row).map((t) => ({ id: "x", cohort: m.cohort, ...t, title: "", youtube_id: "v", created_at: `${m.mw}T00:00:00Z`, class_day: m.mw })) as never[];
    for (const [status, cohort] of [["pending", m.cohort], ["refunded", m.cohort], ["cancelled", m.cohort], ["paid", "2026-11"]]) {
      const a = { id: "a", cohort, course: "intensive", track: "all", slot: row.slot, kind: "online", status, student_no: "1" } as never;
      assert.equal(liveLinkFor(a, lectures, row.slot, undefined, m.mw), null);
      assert.deepEqual(liveNos([a], lectures), []);
    }
  }
});

test("하루 방송을 차례로 켜면 칸마다 하나씩 · 반도 맞게 (12월 평달 · 1월 방학)", () => {
  for (const m of MONTHS) {
    const rows = boardRows(m.cohort);
    const casts = rows.map((r, i) => ({ id: `v${i}`, start: new Date(Date.parse(`${m.tt}T${r.from}:00+09:00`) + (i % 2 ? 12 : -8) * 60000).toISOString(), privacy: "unlisted" })); // 8분 일찍 · 12분 늦게 번갈아
    const plan = planAuto(rows, casts, m.tt, [], () => 1);
    assert.deepEqual(plan.map((p) => p.row.id), rows.map((r) => r.id), m.cohort);
    assert.deepEqual(plan.map((p) => p.cast.id), casts.map((c) => c.id), m.cohort);
    assert.ok(plan.every((p) => !p.title.includes("이어서")));
  }
});

test("개강 · 종강 시점: 개강일 오전 9시에 열리고, 다음 달 개강 전날까지 보고, 개강일 0시에 닫혀요", () => {
  // 실제 일정표: 12월반 12/1 ~ 12/24, 1월반 1/4 ~ 1/28
  const dec = { openAt: openAtOf("2026-12-01"), until: viewUntil("2027-01-04", ["2026-12-24"]) };
  assert.equal(dec.until, "2027-01-03");
  assert.equal(canViewNow(dec, "2026-12-01", Date.parse("2026-12-01T08:59:00+09:00")), false);
  assert.equal(canViewNow(dec, "2026-12-01", Date.parse("2026-12-01T09:00:00+09:00")), true);
  assert.equal(canViewNow(dec, "2027-01-03", Date.parse("2027-01-03T23:59:00+09:00")), true);
  assert.equal(canViewNow(dec, "2027-01-04", Date.parse("2027-01-04T00:00:00+09:00")), false);
  const jan = { openAt: openAtOf("2027-01-04"), until: viewUntil(null, ["2027-01-28"]) }; // 2월 수업일을 모르면 종강 + 7일
  assert.equal(canViewNow(jan, "2027-01-03", Date.parse("2027-01-03T23:00:00+09:00")), false);
  assert.equal(canViewNow(jan, "2027-01-04", Date.parse("2027-01-04T09:00:00+09:00")), true);
  assert.equal(jan.until, "2027-02-04");
});
