import "server-only";
import { todayKST } from "./config";
import { hashPin } from "./auth";
import {
  addAttendance, addHomeworkSticker, addLecture, createApplication, createAudioLink, createSpecialLecture, getApplication,
  isPreview, saveLoginLink, saveMission, saveTestResult, updateApplication,
} from "./db";
import { classDaysOf } from "./classCalendar";
import { planFor } from "./dailyTests";
import { shiftMonth } from "./signupMonths";

// ── 화면 확인용 예시 데이터 (DB 연결이 없는 미리보기 모드 + 환경변수 VELLA_DEMO=1 일 때만) ──
// 실제 DB가 연결되면(isPreview=false) 절대 아무것도 하지 않아요.
// 예시 학생: 박지은 (비밀번호 1234, 이번 달 문풀반 종합 저녁 · 불라방 택배) / 이서윤 (1234, 다음 달 시작반 격일 화목 오전 · 현장)
// 최민재·정하린 (다음 달 불라방 현장 수령: 준비 · 미납)
// 관리자 미리보기 비밀번호: vella
const g = globalThis as unknown as { __vellaDemo?: Promise<void> };

export function ensureDemo() {
  if (!isPreview || process.env.VELLA_DEMO !== "1") return Promise.resolve();
  return (g.__vellaDemo ??= seed());
}

const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

async function seed() {
  const today = todayKST();
  const cohort = today.slice(0, 7);
  const next = shiftMonth(cohort, 1);

  // 박지은: 이번 달 문풀반 종합 저녁 (개강 전에 신청·납부)
  const a = await createApplication({
    cohort, kind: "online", course: "solve", track: "all", continuing: false, slot: "pm", pickup_date: null, pickup_time: null,
    books: ["solve_rc1", "lc1"], pickup: "delivery", name: "박지은", phone: "01012345678", depositor: "박지은", address: "부산 해운대구 (예시)", amount: 24000, pin_hash: hashPin("1234"),
  });
  await updateApplication(a, { status: "paid" });
  const appA = (await getApplication(a))!;
  appA.created_at = `${shiftMonth(cohort, -1)}-25T03:00:00Z`;
  appA.paid_at = `${shiftMonth(cohort, -1)}-25T03:10:00Z`;
  const days = await classDaysOf(appA);
  const past = days.filter((d) => d < today);
  for (const [i, d] of past.entries()) {
    if (i % 6 !== 4) await addAttendance(a, d); // 한두 번 결석
    if (i % 5 !== 3) await addHomeworkSticker(a, d, `${d}T13:00:00Z`);
  }
  // 데일리 테스트 몇 개 (지난 수업일)
  const { plan } = await planFor(cohort);
  for (const d of past.slice(-6, -1)) {
    for (const spec of plan.get(d) ?? []) {
      await saveTestResult({ app_id: a, cohort, day: d, kind: spec.kind, test_no: spec.no, questions: spec.questions, score: Math.max(0, spec.questions - 3), wrong: [3, 7, 12], late: false });
    }
  }
  await saveMission({ app_id: a, prev_score: "620", target_score: "750", exam_month: next, affiliation: null, instagram: null, message: null, intro_at: new Date().toISOString(), cafe_at: new Date().toISOString(), blog_at: null, insta_at: null });
  await addLecture({ cohort, course: "solve", part: "lc", slot: "pm", title: `${Number(cohort.slice(5))}월 문풀반 LC (예시)`, youtube_id: "M7lc1UVf-VE" });
  await addLecture({ cohort, course: "solve", part: "rc", slot: "pm", title: `${Number(cohort.slice(5))}월 문풀반 RC (예시)`, youtube_id: "M7lc1UVf-VE" });
  await createAudioLink({ cohort, book: "lc1", title: "LC 1 · 01회 수업 (예시)", sort_order: 1, link_url: "https://example.com/lc1-01" });
  await createAudioLink({ cohort, book: "lc1", title: "LC 1 · 02회 수업 (예시)", sort_order: 2, link_url: "https://example.com/lc1-02" });
  // 다가오는 특강 (마감 전)
  const special = addDays(today, 3);
  if (special.startsWith(cohort)) {
    await createSpecialLecture({ event_date: special, title: "적중 모의고사 + 풀이 (예시)", starts_at: "10:00", ends_at: null, registration_deadline: null, published: true });
  }

  // 이서윤: 다음 달 시작반 격일 화목 오전 (개강 전)
  const b = await createApplication({
    cohort: next, kind: "onsite", course: "start", track: "alt_tt", continuing: false, slot: "am", pickup_date: null, pickup_time: null,
    books: ["concept", "start_rc", "lc2"], pickup: "classroom", name: "이서윤", phone: null, depositor: "이서윤", address: null, amount: 30000, pin_hash: hashPin("1234"),
  });
  await updateApplication(b, { status: "paid" });

  // 불라방 현장 수령(데스크) 예시: 최민재(납부 완료 · 준비) / 정하린(미납)
  const c = await createApplication({
    cohort: next, kind: "online", course: "solve", track: "all", continuing: false, slot: "pm", pickup_date: `${next}-01`, pickup_time: "18:30",
    books: ["solve_rc2", "lc2"], pickup: "classroom", name: "최민재", phone: "01023456789", depositor: "최민재", address: null, amount: 20000, pin_hash: hashPin("1234"),
  });
  await updateApplication(c, { status: "paid" });
  await createApplication({
    cohort: next, kind: "online", course: "start", track: "all", continuing: false, slot: "am", pickup_date: `${next}-02`, pickup_time: "10:00",
    books: ["concept", "start_rc", "lc2"], pickup: "classroom", name: "정하린", phone: "01034567890", depositor: "정하린", address: null, amount: 30000, pin_hash: hashPin("1234"),
  });

  // 연장권 화면 확인용 (VELLA_DEMO_EXT=1 일 때만): 박지은 이번 달 강의를 다음 달 21일까지 + 다음 달 시작반 오전 신청 (같은 계정)
  if (process.env.VELLA_DEMO_EXT) {
    const account = "22222222-2222-4222-8222-222222222222";
    Object.assign(appA, { view_extended_until: `${next}-21`, audio_extended_until: `${next}-21`, account_id: account, student_no: "222222" });
    // 3 = 다음 달은 구글 계정으로 따로 신청한 학생 (계정 합치기 확인용)
    const split = process.env.VELLA_DEMO_EXT === "3";
    const [acc2, no2] = split ? ["33333333-3333-4333-8333-333333333333", "333333"] : [account, "222222"];
    if (split) {
      await saveLoginLink({ provider: "kakao", subject: "demo-kakao", account_id: account, email: null, nickname: null });
      await saveLoginLink({ provider: "google", subject: "demo-google", account_id: acc2, email: null, nickname: null });
    }
    if (split || process.env.VELLA_DEMO_EXT === "2") {
      const n = await createApplication({
        cohort: next, kind: "online", course: "start", track: "all", continuing: false, slot: "am", pickup_date: null, pickup_time: null,
        books: ["concept", "start_rc", "lc2"], pickup: "delivery", name: "박지은", phone: "01012345678", depositor: "박지은", address: "부산 해운대구 (예시)", amount: 34000, pin_hash: "", account_id: acc2, student_no: no2,
      });
      await updateApplication(n, { status: "paid" });
      (await getApplication(n))!.created_at = `${cohort}-26T03:00:00Z`;
      await addLecture({ cohort: next, course: "start", part: "rc", slot: "am", title: `${Number(next.slice(5))}월 시작반 RC (예시)`, youtube_id: "M7lc1UVf-VE" });
    }
  }

  // 스티커 순위 화면 확인용 (VELLA_DEMO_RANK=1 일 때만): 이번 달 시작반 종합 오전 학생 8명, 출석·숙제를 조금씩 다르게
  if (process.env.VELLA_DEMO_RANK === "1") {
    const names = ["김하늘", "오지후", "한서진", "윤도현", "강예린", "송민서", "임채원", "조은우"];
    for (const [n, name] of names.entries()) {
      const id = await createApplication({
        cohort, kind: n % 2 ? "online" : "onsite", course: "start", track: "all", continuing: false, slot: n % 3 ? "am" : "pm", pickup_date: null, pickup_time: null,
        books: ["concept", "start_rc", "lc2"], pickup: "classroom", name, phone: null, depositor: name, address: null, amount: 30000, pin_hash: hashPin("1234"),
      });
      await updateApplication(id, { status: "paid" });
      const app = (await getApplication(id))!;
      app.created_at = `${shiftMonth(cohort, -1)}-25T03:00:00Z`;
      const skip = [0, 0, 1, 2, 2, 4, 7, 11][n]; // 빠진 스티커 수 (공동 등수가 나오게)
      for (const [i, d] of (await classDaysOf(app)).filter((x) => x < today).entries()) {
        if (i >= skip / 2) await addAttendance(id, d);
        if (i >= skip - Math.floor(skip / 2)) await addHomeworkSticker(id, d, `${d}T13:00:00Z`);
      }
    }
  }

  // 개강일 몰림 시험용 (VELLA_DEMO_LOAD=인원): 이번 달 여러 반 학생을 '입금 대기'로 만들어요. 5명마다 1명 불라방, 같은 이름·금액 2쌍
  const load = Number(process.env.VELLA_DEMO_LOAD ?? 0);
  if (load > 0) {
    const kinds = [["start", "all", ["concept", "start_rc", "lc1"], 30000], ["solve", "all", ["solve_rc1", "lc1"], 20000], ["intensive", "all", ["concept", "start_rc", "solve_rc1", "lc1"], 40000], ["start", "alt_mw", ["concept", "start_rc", "lc1"], 30000], ["start", "lc", ["lc1"], 10000]] as const;
    const L = "가나다라마바사아자차카타파하";
    for (let n = 0; n < load; n++) {
      const [course, track, books, amount] = kinds[n % kinds.length];
      const slot = course === "start" ? (["am", "af", "pm"] as const)[n % 3] : (["am", "af"] as const)[n % 2];
      const name = `시${L[Math.floor(n / 14) % 14]}${L[n % 14]}`;
      await createApplication({
        cohort, kind: n % 5 === 3 ? "online" : "onsite", course, track, continuing: false, slot, pickup_date: null, pickup_time: null,
        books: [...books], pickup: "classroom", name: n >= load - 2 ? `시가${L[(n - load + 2)]}` : name, phone: `0107000${String(n).padStart(4, "0")}`, depositor: n >= load - 2 ? `시가${L[n - load + 2]}` : name, address: null,
        amount: n >= load - 2 ? kinds[n - load + 2][3] : amount, pin_hash: hashPin("1234"), student_no: String(300000 + n),
      });
    }
  }
}
