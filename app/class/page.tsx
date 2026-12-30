import { crossAllowed, crossMonth, slotOpen } from "@/lib/cross";
import Link from "next/link";
import CrossInvite from "@/components/CrossInvite";
import MergeInvite from "@/components/MergeInvite";
import { studentNudges, studentPopups } from "@/lib/studentNudges";
import StudentPopups from "@/components/StudentPopups";
import { homeworkSourceDay, requestItems, singleLc, vocaTestNo, answerSetName, answerSetCourse } from "@/lib/homeworkFormat";
import { myProfileState } from "@/lib/profileServer";
import { after } from "next/server";
import { BOOKS, COURSES, PARTS, TIME_SLOTS, slotsFor, slotIcon, isTimeSlot, TRACKS, TRACK_PARTS, cohortLabel, isAlt, todayKST, won, missionTotal, DESK, isDeskPickup, deskMinDay } from "@/lib/config";
import { liveState } from "@/lib/live";
import AddToHome from "@/components/AddToHome";
import Reload from "@/components/Reload";
import Icon from "@/components/Icon";
import IconText from "@/components/IconText";
import StudentTabBar from "@/components/StudentTabBar";
import NoticePopupHost from "@/components/notices/NoticePopupHost";
import BookReceived from "@/components/BookReceived";
import BookReceivedPopup from "@/components/BookReceivedPopup";
import RemindPopup from "@/components/RemindPopup";
import TestForm from "@/components/tests/TestForm";
import { studentTests, takesTests } from "@/lib/dailyTests";
import { TEST_LABEL } from "@/lib/tests";
import { specialConfirmed, specialDay } from "@/lib/special";
import { oldAnswerKey, oldBookAnswer, oldBookKey } from "@/lib/oldBook";
import { listMyCross, listAudios, listHomeworkFeedback, listHomeworkPosts, listMyHomeworkRequests, listVocaKeys, listLectures, listMissions, listStamps, photoUrls, getSetting, type HomeworkPost, getSpecialRegistrationsFor, listSpecialLectures } from "@/lib/db";
import { missionCount, missionFor } from "@/lib/mission";
import { audioBooksFor, dayDiff, studentAudioWindow } from "@/lib/audio";
import { activeStudentApps } from "@/lib/student";
import { canWatch, covers, liveLinkFor, lectureDay } from "@/lib/access";
import type { TimeSlot } from "@/lib/config";
import { studentLogout } from "@/app/actions";
import AudioPopup from "@/components/audio/AudioPopup";
import LoginCard from "./LoginCard";
import StickerBoard from "./StickerBoard";
import SocialButtons from "@/components/SocialButtons";
import { loginSetup } from "@/lib/socialServer";
import { defaultHolidays, holidayKey, parseHolidays, schoolDaysFor, scheduleClassFor, scheduleKey } from "@/lib/schedule";
import { classAppsFor } from "@/lib/classCohort";
import LiveEnter from "@/components/LiveEnter";
import { studentDays, missionOpening } from "@/lib/studentDays";
import { studyEligible } from "@/lib/study";
import { vocaEligible } from "@/lib/vocaGame";
import { shiftMonth } from "@/lib/signupMonths";
import { publicSpecials } from "@/lib/specialPlan";
import { boardsFor, studentKeyOf } from "@/lib/gifts";
import { giftWindowOpen } from "@/lib/stickerComplete";
import { getGiftDraw } from "@/lib/db";
import GiftDraw from "@/components/gift/GiftDraw";
import { expireUnpaid } from "@/lib/cancellations";
import { getApplications } from "@/lib/db";
import { getStudentIds } from "@/lib/auth";
import CancelledNotice from "@/components/CancelledNotice";
import { cohortOpenAt, cohortFirstDay, viewInfo } from "@/lib/viewWindowServer";
import PickupRepick from "@/components/PickupRepick";
import { canViewNow, dayLabelKo, isOpened, openLabel, viewOpen, viewPhase, viewableCohorts } from "@/lib/viewWindow";
import { signupMonths } from "@/lib/signupMonthsServer";
import { safe } from "@/lib/safe";
import { classDaysOf, holidaysOf } from "@/lib/classCalendar";
import { chatRoomFor, preCourseFor, type ChatRoom } from "@/lib/preCourse";
import PreCourseCard from "@/components/PreCourseCard";

const nextMonthOf = (today: string) => shiftMonth(today.slice(0, 7), 1);

export const dynamic = "force-dynamic";
export const metadata = { title: "강의실 · vella_toeic", robots: { index: false } };

// 학생에게 보이는 강의 이름: 회차·날짜·시간대는 칸 제목과 탭에 이미 있으니 과목만 ('시작반 RC' → 'RC 강의', 'LC 공통' → 'LC 강의'). 직접 쓴 제목은 그대로.
// 속성반(both = true)은 시작반 RC와 문풀반 RC를 둘 다 들으니 반 이름을 남겨요 ('시작반 RC 강의' · '문풀반 RC 강의').
function studentLectureTitle(title: string, both = false) {
  const t = title.replace(/^\d+회 · /, "").replace(/^\d{1,2}\/\d{1,2}\([^)]*\)\s*/, "").replace(/ · (오전반|저녁반)$/, "").trim();
  const rc = t.match(/^(시작반|문풀반|속성반)\s*RC$/);
  if (rc) return both && rc[1] !== "속성반" ? `${rc[1]} RC 강의` : "RC 강의";
  if (/^LC(\s*공통)?$/.test(t)) return "LC 강의";
  return t || title;
}

export default async function ClassRoom({ searchParams }: { searchParams: Promise<{ t?: string; m?: string; expired?: string }> }) {
  after(() => safe("expireUnpaid", () => expireUnpaid(), null)); // 30분 지난 입금 대기 자동 취소는 화면을 보낸 뒤에 (1분에 한 번, 실패해도 강의실은 열려요)
  const { loggedIn, apps } = await activeStudentApps();
  const profileTodo = loggedIn && apps.length > 0 && ((await safe("class.profile", () => myProfileState(), null))?.steps.length ?? 0) > 0;
  if (!loggedIn) return <LoginCard />;
  // 환불·삭제된 수강생은 아무것도 볼 수 없어요. 취소된 신청만 있으면 취소 안내를 보여줘요.
  if (apps.length === 0) {
    const cancelled = (await safe("cancelledApps", async () => getApplications(await getStudentIds()), [])).filter((a) => a.status === "cancelled").sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
    if (cancelled) return <CancelledNotice reason={cancelled.cancel_reason} retryHref={`/guide/${cancelled.kind}`} kakao={await getSetting("kakao_channel_url")} />;
    return (
      <div className="pt-12">
        <div className="card mx-auto max-w-sm space-y-3 text-center">
          <p className="font-jua text-2xl text-sky-ink">로그인 후 이용해 주세요</p>
          <p className="text-slate-600">수강 신청을 마친 계정으로 다시 로그인해 주세요.</p>
          <form action={studentLogout}><button className="btn w-full">다시 로그인하기</button></form>
        </div>
      </div>
    );
  }

  const name = apps[0].name;
  const loginInfo = await safe("loginSetup", () => loginSetup(), { mode: "pin" as const, providers: [], pin: true });
  const paid = apps.filter(canWatch).sort((a, b) => b.cohort.localeCompare(a.cohort));

  // 스티커판: 같은 기수·같은 수업 학생들의 출석 날짜 = 수업일
  // 수업 기수(날짜 기준): 모집 기수를 다음 달로 바꿔도 이번 달 라이브·테스트는 그대로 열려요
  const { cohort } = await safe("classAppsFor", () => classAppsFor(paid), { cohort: paid[0]?.cohort ?? null, apps: paid });
  const [cafeUrl, account] = await Promise.all([getSetting("cafe_homework_url"), getSetting("bank_account")]);
  const pending = apps.filter((a) => a.status === "pending");
  const today = todayKST();
  // 🎁 스티커판 완성 선물: 수업 기수 신청 기준, 학생 1명당 기수마다 1번 (격일반은 선물 없이 축하만)
  const giftApps = paid.filter((a) => a.cohort === cohort);
  const [giftBoards, kakaoChannel] = await Promise.all([safe("boardsFor", () => boardsFor(giftApps, today), []), safe("kakaoChannel", () => getSetting("kakao_channel_url"), "")]);
  const myDraw = cohort && giftApps.length ? await safe("getGiftDraw", () => getGiftDraw(cohort, studentKeyOf(giftApps)), null) : null;
  const giftDone = giftBoards.find((b) => b.eligible && b.status.complete);
  const showGift = !!myDraw || (!!giftDone && giftWindowOpen(giftDone.status.last, today));
  const stamps = await safe("listStamps", () => listStamps(paid.map((a) => a.id), true), { attendance: [], homework: [] }); // 덜 낸 숙제(pending · 녹음 숙제 날)도 함께 — 별·진행 계산에는 done만 써요
  // 쌤이 미리 올려 둔 숙제는 그 수업 날이 돼야 학생 화면으로 보내요 (주소·화면 소스로도 미리 볼 수 없게, 2026-12-30)
  // 숙제 (SQL 55): 쌤이 올린 반별 숙제 글 + 내가 낸 사진 주소. 실패해도 강의실은 열려요.
  const hwPosts = await safe("homeworkPosts", async () => new Map(await Promise.all([...new Set(paid.map((a) => a.cohort))].map(async (c) => [c, (await listHomeworkPosts(c)).filter((p) => p.day <= today)] as const))), new Map<string, HomeworkPost[]>());
  // 풀이 듣고 싶은 문제: 내가 보낸 번호 (SQL 68)
  const myRequests = await safe("homeworkRequests", () => listMyHomeworkRequests(paid.map((a) => a.id)), []);
  // 단어 테스트 답안: 시작반 숙제 글에 '단어일기 DAY n' 테스트가 있으면 그 번호 답안을 같이 보여줘요 (시작반 · 속성반 학생에게만 읽어요)
  const vocaNos = paid.some((a) => a.course === "start" || a.course === "intensive") ? [...new Set([...hwPosts.values()].flat().filter((x) => x.course === "start").map((x) => vocaTestNo(x.body)).filter((n): n is number => n != null))] : [];
  const vocaKeys = new Map((await safe("vocaKeys", () => listVocaKeys("start", vocaNos), [])).map((k) => [k.test_no, k.items] as const));
  // 이름 붙은 답안 표 ('[전치사 2 답안]' 줄 · 시작반 글 · 시작반 · 속성반 학생에게만 읽어요)
  const setNames = paid.some((a) => a.course === "start" || a.course === "intensive") ? [...new Set([...hwPosts.values()].flat().filter((x) => x.course === "start").map((x) => answerSetName(x.body)).filter((n): n is string => n != null))] : [];
  const answerSets = new Map(await safe("answerSets", () => Promise.all(setNames.map(async (n) => [n, (await listVocaKeys(answerSetCourse(n), [0]))[0]?.items ?? []] as const)), []));
  const hwUrls = await safe("homeworkPhotos", () => photoUrls([...stamps.homework.flatMap((h) => [...(h.photos ?? []), ...(h.audios ?? []).map((x) => x.path)]), ...[...hwPosts.values()].flat().flatMap((x) => x.photos ?? [])]), new Map<string, string>());
  const HW_LABEL = { start: "시작반 숙제", solve: "문풀반 숙제" } as const;
  // 답안 확인 링크 (반별 · 달마다, settings answer_url:기수:반). 속성반은 두 반 모두.
  const answersFor = async (a: (typeof paid)[number]) => {
    const courses = a.course === "intensive" ? (["start", "solve"] as const) : ([a.course] as const);
    const out: { label: string; url: string; course: string }[] = [];
    for (const c of courses) {
      const url = await getSetting(`answer_url:${a.cohort}:${c}`);
      if (url) out.push({ label: courses.length > 1 ? `${c === "start" ? "시작반" : "문풀반"} 답안 확인` : "답안 확인", url, course: c });
    }
    // 이전 버전 교재를 받은 학생: 단어 테스트 답안만 따로 (lib/oldBook.ts)
    const old = oldBookAnswer(a, await getSetting(oldBookKey(a.cohort)), await getSetting(oldAnswerKey(a.cohort)));
    if (old && !out.some((x) => x.url === old.url)) out.push(old);
    return out;
  };
  const answersByApp = new Map(await safe("homeworkAnswers", () => Promise.all(paid.map(async (a) => [a.id, await answersFor(a)] as const)), []));
  // 시작반·문풀반은 자기 반 글만, 속성반은 두 반 글 모두 (RC·LC 단과는 스티커판에서 자기 과목 묶음만).
  // 격일반은 내 수업일을 누르면 '다음 수업일'(안 듣는 날)에 올라온 숙제가 보여요 (lib/homeworkFormat.ts homeworkSourceDay).
  const postsFor = (a: (typeof paid)[number]) => {
    const out: Record<string, { label: string; body: string; images: string[]; voca?: { no: number; items: [string, string, number?][] }; extra?: { name: string; items: [string, string, number?][] }; ask?: { course: string; day: string; items: { key: string; nos: number[] }[]; sent: Record<string, number[]> } }[]> = {};
    const notes: Record<string, string> = {};
    const mine = (hwPosts.get(a.cohort) ?? []).filter((post) => a.course === "intensive" || post.course === a.course);
    const nos = dayNoByApp.get(a.id) ?? {};
    const allDays = Object.keys(nos);
    for (const d of classDays.get(a.id) ?? []) {
      const src = homeworkSourceDay(d, allDays, isAlt(a.track));
      if (!src) continue;
      let list = mine.filter((post) => post.day === src && (post.body.trim() || post.photos?.length));
      // 속성반: 두 반 글의 LC 숙제가 같은 내용이라 LC는 한 번만 보여줘요 (시작반 글 먼저)
      if (a.course === "intensive" && list.length > 1) {
        list = [...list].sort((x, y) => (x.course === "start" ? 0 : 1) - (y.course === "start" ? 0 : 1));
        const bodies = singleLc(list.map((post) => post.body));
        list = list.map((post, i) => ({ ...post, body: bodies[i] }));
      }
      if (list.length) out[d] = list.map((post) => { const no = post.course === "start" ? vocaTestNo(post.body) : null; const items = no != null ? vocaKeys.get(no) : undefined; return { label: HW_LABEL[post.course], body: post.body, images: (post.photos ?? []).flatMap((k) => hwUrls.get(k) ?? []), voca: no != null && items?.length ? { no, items } : undefined, extra: (() => { const n = post.course === "start" ? answerSetName(post.body) : null; const rows = n ? answerSets.get(n) : undefined; return n && rows?.length ? { name: n, items: rows } : undefined; })(), ask: { course: post.course, day: post.day, items: requestItems(post.body, a.track), sent: myRequests.find((r) => r.app_id === a.id && r.course === post.course && r.day === post.day)?.picks ?? {} } }; });
      else if (src !== d) notes[d] = `DAY ${nos[src] ?? ""} 수업 후 공개됩니다`.replace("DAY  ", "다음 ");
    }
    return { posts: out, notes };
  };
  // 내가 낸 사진 + 쌤이 사진 위에 남긴 코멘트(SQL 60, 자기 사진 것만)
  const hwFeedback = await safe("homeworkFeedback", () => listHomeworkFeedback(paid.map((a) => a.id)), []);
  const photosFor = (appId: string) => Object.fromEntries(stamps.homework.filter((h) => h.app_id === appId && h.photos?.length).map((h) => [h.day, (h.photos ?? []).flatMap((k) => {
    const url = hwUrls.get(k);
    return url ? [{ url, pins: hwFeedback.filter((f) => f.app_id === appId && f.photo_path === k).map((f) => ({ id: f.id, x: f.x, y: f.y, body: f.body, reply: f.reply ?? null })) }] : [];
  })]));
  const missions = await safe("listMissions", () => listMissions(apps.map((a) => a.id)), []);
  // 권한 오픈: 기수마다 개강일 오전 9시 (그 전에는 예비수강생 · 강의 목록·라이브 링크·음원이 안 열려요). 계산에 실패하면 막지 않아요.
  const opensAt = new Map(await safe("cohortOpenAt", () => Promise.all([...new Set(paid.map((a) => a.cohort))].map(async (c) => [c, await cohortOpenAt(c)] as const)), []));
  const opened = (c: string) => isOpened(opensAt.get(c));
  // LC 음원: 본인 반 첫 수업일(또는 납부일)부터 종강일까지 보여요. (종강 직전 납부는 최소 7일, 개강일은 오전 9시부터)
  const audioBoxes = new Map(await safe("audioBoxes", () => Promise.all(paid.filter((a) => audioBooksFor(a).length > 0).map(async (a) => {
    const period = await studentAudioWindow(a);
    const books = audioBooksFor(a);
    const list = period && today >= period.start && today <= period.end && opened(a.cohort)
      ? (await listAudios(a.cohort)).filter((x) => books.includes(x.book))
      : [];
    return [a.id, { period, list }] as const;
  })), []));
  // 지금 다운로드 기간인 음원 (배너·팝업은 첫 번째 것 기준)
  const audioNow = paid.map((a) => ({ a, box: audioBoxes.get(a.id) }))
    .find((x) => x.box?.period && today >= x.box.period.start && today <= x.box.period.end && opened(x.a.cohort) && x.box.list.length > 0);
  // 미션은 수업 기수 신청 기준 (미션 화면과 같아요 · 1월 수업부터 4개)
  const missionApp = apps.find((a) => a.cohort === cohort) ?? [...apps].sort((a, b) => b.cohort.localeCompare(a.cohort))[0];
  const latestMission = missionCount(missionFor(missionApp.id, missions), missionApp.cohort);
  const MISSION_TOTAL = missionTotal(missionApp.cohort);
  const boardKeys = [...new Map(paid.map((a) => {
    const klass = scheduleClassFor(a.course, a.track);
    return [`${a.cohort}:${klass}`, { cohort: a.cohort, klass }];
  })).values()];
  const schedulesByClass = new Map(await Promise.all(boardKeys.map(async ({ cohort: appCohort, klass }) => {
    const [rawDays, rawHolidays] = await Promise.all([
      getSetting(scheduleKey(appCohort, klass)),
      getSetting(holidayKey(appCohort)),
    ]);
    const holidays = rawHolidays ? parseHolidays(rawHolidays, appCohort) : defaultHolidays(appCohort);
    // 수업일은 공휴일 제외 (라이브 '다음 수업'·스티커판이 공휴일을 수업일로 보지 않게, lib/classCalendar와 같은 규칙)
    return [`${appCohort}:${klass}`, {
      days: schoolDaysFor(rawDays, appCohort, klass).filter((d) => !holidays[d]),
      holidays,
    }] as const;
  })));
  // 신청마다 반 수업일 (격일반은 자기 회차 강의만 보여요 → lib/access.ts covers)
  const classDays = new Map(paid.map((a) => [a.id, schedulesByClass.get(`${a.cohort}:${scheduleClassFor(a.course, a.track)}`)?.days ?? []] as const));
  // 첫 수업 미션 카드는 그 달 개강일부터 (그 전에는 미션 화면도 잠겨요, lib/studentDays.ts missionOpening)
  // (입금 대기 신청의 달은 opensAt에 없어서 따로 읽어요)
  const missionOpenAt = opensAt.has(missionApp.cohort) ? opensAt.get(missionApp.cohort) : await safe("class.missionOpenAt", () => cohortOpenAt(missionApp.cohort), null as string | null);
  const missionOpen = missionOpening(missionOpenAt?.slice(0, 10) ?? null, today).open;
  // DAY 번호: 그 반 주 4일(종합) 수업일 순서. 격일반은 자기 회차(월수반 DAY 1·3·5…, 화목반 DAY 2·4·6…)만 스티커판에 열려요.
  const dayNoByApp = new Map(await Promise.all(paid.map(async (a) => {
    const all = await safe("class.allDays", () => classDaysOf({ cohort: a.cohort, course: a.course, track: "all" }), [] as string[]);
    return [a.id, Object.fromEntries([...all].sort().map((d, i) => [d, i + 1]))] as const;
  })));

  // 문풀반·속성반 데일리 테스트 (이번 달 납부 완료 신청)
  const testApp = paid.find((a) => a.cohort === cohort && takesTests(a));
  const myTests = testApp ? await safe("studentTests", () => studentTests(testApp, today), null) : null;

  // 맨 위 탭 [☀️ 오전반 | 🌙 저녁반]: 본인 시간대가 먼저 선택되고, 교차 수강을 위해 다른 시간대로 바꿔 볼 수 있어요.
  // 열람 기간: 공식 '종강일까지', 실제 '다음 달 개강 전날까지' (lib/viewWindow.ts). 지난 신청은 기록(스티커판 등)만 보여요.
  // 계산에 실패하면 막지 않고 모두 열어 둬요 (지난 강의·라이브가 반드시 보이게)
  const view = await safe("viewInfo", () => viewInfo(paid), new Map(paid.map((a) => [a.id, { end: "9999-12-31", until: "9999-12-31", openAt: null as string | null }])));
  // inWindow = 열람 마감 전(개강 전 예비수강생 포함: 라이브 '다음 수업' 안내·스티커판), viewable = 개강일 9시가 지나 강의를 볼 수 있음
  const inWindow = (a: (typeof paid)[number]) => viewOpen(view.get(a.id)?.until ?? "", today);
  const viewable = (a: (typeof paid)[number]) => canViewNow(view.get(a.id), today);
  // 개강 전(9시 전) 납부 완료 신청: 맨 위에 '○월 강의실은 ○/○(○) 오전 9시에 열려요'
  const notOpened = paid.filter((a) => inWindow(a) && !viewable(a) && view.get(a.id)?.openAt).sort((x, y) => x.cohort.localeCompare(y.cohort));
  // 강의는 열람 가능한 신청의 기수만 읽어요 (연장 기간 포함, 끝난 기수는 읽지 않아요)
  const lectureCohorts = viewableCohorts(paid, view, today);
  // 유튜브 방송 자동 연결: 수업 시간에 켜진 방송을 확인해 오늘 수업 칸에 올려요 (25초에 한 번 · 실패해도 화면은 그대로)
  await safe("class.syncLive", async () => (await import("@/lib/youtubeLive")).syncLive(), [] as string[], 3500);
  const lectures = lectureCohorts.length ? await listLectures(lectureCohorts) : [];
  const nextMonth = nextMonthOf(today);
  // 그 신청의 다음 달 신청이 있는지 (연장 안내에서 '다음 달 수업도 함께해요' 버튼을 띄울지)
  const hasNextOf = (a: (typeof paid)[number]) => apps.some((x) => x.cohort === shiftMonth(a.cohort, 1));
  const signupMonth = (await safe("signupMonths", () => signupMonths(), []))[0] ?? null;
  // 열람 가능한 신청이 없고 이번 달·다음 달 신청도 없으면 맨 위에 '열람 기간이 끝났어요'
  const allClosed = paid.length > 0 && !paid.some(inWindow) && !apps.some((x) => x.cohort === today.slice(0, 7) || x.cohort === nextMonth);
  const lastClosed = [...paid].sort((x, y) => y.cohort.localeCompare(x.cohort))[0];
  const liveApp = paid.find((a) => a.cohort === cohort && inWindow(a));
  const { t, m, expired } = await searchParams;
  // 연장권으로 지난달 강의를 보는 학생이 새 달도 신청했으면: 맨 위에서 달을 골라 봐요 (2026-12-30 Vella: 새 달이 메인 · 지난달은 골라서)
  const oldApp = paid.find((a) => viewable(a) && today > (view.get(a.id)?.end ?? "9999") && paid.some((x) => x.cohort > a.cohort)) ?? null;
  const newCohort = paid[0]?.cohort ?? "";
  const sel = !oldApp ? "" : m === oldApp.cohort || m === newCohort ? m : opened(newCohort) ? newCohort : oldApp.cohort;
  const looking = !!oldApp && sel === oldApp.cohort; // 지난달 강의를 보는 중 → 이번 달 라이브·할 일은 숨겨요
  // 시작반 격일반 이어듣기: 개강 3일 전 ~ 첫 수업일까지 '지난달 교재 챙겨 오기' 카드 (첫 수업일이 지나면 숨김)
  const bringBooks = await safe("bringBooks", async () => {
    for (const a of apps.filter((x) => x.continuing && x.course === "start" && x.status !== "refunded" && x.status !== "cancelled")) {
      const [days, holidays] = await Promise.all([classDaysOf(a), holidaysOf(a.cohort)]);
      const first = days.filter((d) => !holidays[d]).sort()[0];
      if (!first) continue;
      const from = new Date(Date.parse(`${first}T00:00:00Z`) - 3 * 86400000).toISOString().slice(0, 10);
      if (today < from || today > first) continue;
      const tomorrow = new Date(Date.parse(`${today}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);
      return today === first ? "오늘" : first === tomorrow ? "내일" : `${dayLabelKo(first)} 첫`;
    }
    return null;
  }, null);
  // 개강 전 학생: 맨 위 '○월 수업 준비 중' 카드 · 단톡방은 달마다 새 방, 그 반 개강 전날부터 (lib/preCourse.ts)
  const [pre, chat] = await Promise.all([
    safe("preCourse", () => preCourseFor(apps, today), null),
    safe("chatRoom", () => chatRoomFor(apps, today), null as ChatRoom),
  ]);
  // 시간대 탭: 그 달 내 반에 있는 시간대만 (평달 오전·저녁 / 방학 달 오전·오후·저녁, 문풀반·속성반은 저녁 없음)
  // 방학 달(1·2월)은 탭이 없어요: 등록한 시간대 강의 + 교차수강을 신청한 날의 라이브 (2026-12-30 Vella, lib/cross.ts slotOpen)
  const myMoves = paid.some((a) => crossMonth(a.cohort)) ? await safe("myCross", () => listMyCross(paid.map((a) => a.id), today), []) : [];
  const tabApp = paid.find((a) => !crossMonth(a.cohort) && viewable(a) && (!oldApp || a.cohort === sel)) ?? (liveApp && !crossMonth(liveApp.cohort) ? liveApp : null);
  const tabSlots: TimeSlot[] = tabApp ? slotsFor(tabApp.cohort, tabApp) : ["am", "pm"];
  const ownSlot: TimeSlot = tabApp?.slot ?? liveApp?.slot ?? paid[0]?.slot ?? "am";
  const tab: TimeSlot = t && isTimeSlot(t) && tabSlots.includes(t) ? t : ownSlot;

  // 맨 위 "🔴 라이브 입장": 고른 시간대 수업 10분 전 ~ 종료까지 빨간색, 그 외엔 다음 라이브 안내
  // 다가오는 특강 신청 (취소 제외) → 라이브 버튼 아래 작은 카드
  const [mySpecialRegs, specialEvents] = await safe("mySpecials", () => Promise.all([getSpecialRegistrationsFor(apps.map((x) => x.id)), listSpecialLectures().then(publicSpecials)]), [[], []] as [Awaited<ReturnType<typeof getSpecialRegistrationsFor>>, Awaited<ReturnType<typeof listSpecialLectures>>]);
  const mySpecials = mySpecialRegs
    .filter((r) => r.deposit !== "cancelled")
    .map((r) => ({ r, e: specialEvents.find((e) => e.id === r.special_lecture_id) }))
    .filter((x): x is { r: typeof x.r; e: NonNullable<typeof x.e> } => !!x.e && x.e.event_date >= today)
    .sort((x, y) => x.e.event_date.localeCompare(y.e.event_date));
  const liveButton = (() => {
    if (!liveApp) return null;
    const schedule = schedulesByClass.get(`${liveApp.cohort}:${scheduleClassFor(liveApp.course, liveApp.track)}`);
    const state = crossMonth(liveApp.cohort)
      ? liveState(liveApp, schedule?.days ?? [], Date.now(), myMoves.filter((m) => m.app_id === liveApp.id))
      : liveState({ ...liveApp, slot: tab }, schedule?.days ?? []);
    if (!state.open) {
      return (
        <div className="flex items-center gap-3 rounded-[22px] border border-sky-deep/10 bg-white px-5 py-4 text-slate-500 shadow-[0_6px_22px_rgba(18,64,92,0.07)]">
          <Icon name="live" size={36} />
          <div className="flex-1">
          <p className="font-jua text-xl text-sky-ink">라이브 입장</p>
          <p className="text-sm">{state.next ? `다음 라이브: ${state.next}` : "이번 달 라이브가 모두 끝났어요"}</p>
          </div>
        </div>
      );
    }
    const link = liveLinkFor(liveApp, lectures.filter((l) => slotOpen(liveApp, l, myMoves, today)), state.slot, classDays, today);
    const chatName = liveApp.kind === "online" ? liveApp.name : undefined; // 불라방: 유튜브 채팅창에 이름 남기기 (2026-12-08 Vella)
    return link ? (
      <div>
      <LiveEnter href={`https://youtu.be/${link.youtube_id}`} copy={chatName} className="flex items-center gap-3 rounded-[22px] bg-gradient-to-br from-[#ff7a7f] to-[#e5484d] px-5 py-4 text-white shadow-[0_6px_0_#b8383c,0_12px_30px_rgba(229,72,77,0.3)] active:translate-y-1 active:shadow-[0_3px_0_#b8383c]">
        <Icon name="livedot" size={34} className="vt-pulse" />
        <div className="flex-1">
        <p className="font-jua text-2xl">라이브 입장</p>
        <p className="text-sm opacity-90">{state.label} · 눌러서 입장해요</p>
        </div>
      </LiveEnter>
      {chatName && <p className="mt-2 rounded-2xl bg-[#fff8dc] px-3 py-2 text-center text-sm leading-relaxed text-[#7a5a00]">입장하면 유튜브 채팅창에 <b>이름({chatName})</b>을 남겨 주세요. 버튼을 누르면 이름이 복사돼서 붙여넣기만 하면 돼요!</p>}
      </div>
    ) : (
      <div className="rounded-[22px] border border-red-200 bg-[#fff1f1] px-5 py-4 text-center text-red-600">
        <p className="flex items-center justify-center gap-2 font-jua text-2xl"><Icon name="livedot" size={28} className="vt-pulse" />라이브 곧 시작</p>
        <p className="mt-1 text-sm">{state.label} · 라이브 링크가 올라오면 여기서 바로 입장해요.</p>
        <Reload label="링크 올라왔는지 확인하기" className="mt-2 rounded-full bg-white px-4 py-1.5 text-sm font-bold text-red-600 shadow-sm" />
      </div>
    );
  })();

  // 교재 수령 날짜 다시 고르기: 쌤이 열어 준 신청(settings pickup_repick)만 (2026-12-17 Vella)
  const repickIds = (await safe("pickupRepick", () => getSetting("pickup_repick"), "")).split(",").map((x) => x.trim()).filter(Boolean);
  const repickApp = apps.find((a) => repickIds.includes(a.id) && isDeskPickup(a) && a.status === "paid");
  const repickMin = repickApp ? deskMinDay(repickApp.cohort, today, await safe("cohortFirstDay", () => cohortFirstDay(repickApp.cohort), null)) : "";
  // 새 달 강의실이 열렸으면 볼 수 없는 지난달은 맨 아래 한 줄('내 기록')로 접어요. 연장권 달은 위에서 고른 때만
  const isPast = (a: (typeof paid)[number]) => !viewable(a) && today > (view.get(a.id)?.end ?? "9999") && paid.some((x) => x.cohort > a.cohort && opened(x.cohort));
  const pastApps = looking ? [] : paid.filter(isPast);
  const mainApps = paid.filter((a) => (oldApp ? a.cohort === sel : !isPast(a)))
    .sort((a, b) => Number(opened(b.cohort)) - Number(opened(a.cohort))); // 아직 안 열린 다음 달은 수업 중인 달 아래로
  const slotTabs = tabApp && (

        <div>
          <div className={`grid gap-1 rounded-2xl bg-white p-1 shadow-[0_2px_0_#d5ecf9] ${tabSlots.length > 2 ? "grid-cols-3" : "grid-cols-2"}`}>
            {tabSlots.map((s) => (
              <Link key={s} href={`/class?${looking ? `m=${sel}&` : ""}t=${s}`} scroll={false} className={`rounded-xl py-2.5 text-center font-jua text-lg ${tab === s ? "bg-sky-deep text-white" : "text-sky-ink"}`}>
                <span className="inline-flex items-center gap-1.5"><Icon name={slotIcon(s)} size={20} />{TIME_SLOTS[s]}</span>
              </Link>
            ))}
          </div>
          {tab !== ownSlot && <p className="mt-1.5 text-center text-xs text-slate-500">내 수강 시간은 {TIME_SLOTS[ownSlot]}이에요. 같은 반 수업은 교차 수강할 수 있어요.</p>}
        </div>
  );
  const myNo = apps.map((a) => a.student_no).find((x) => !!x) ?? null; // 개인번호: 이름 옆에 바로
  // 스티커판 아래로 내린 것 (2026-12-30 Vella: 스티커판 가기 전에 정보가 너무 많아요). 교차수강은 아래 메뉴 막대에 있어요
  const below = (
    <div className="space-y-4">
      {profileTodo && (
        <Link href="/welcome" className="flex items-center justify-between gap-3 rounded-2xl border-2 border-sky-main bg-white px-4 py-3">
          <span className="inline-flex items-center gap-2 font-bold text-sky-ink"><Icon name="people" size={24} />내 정보 입력이 남았어요 <span className="text-sm font-normal text-slate-500">· 1분</span></span>
          <span className="text-sky-main">›</span>
        </Link>
      )}

      {/* 작은 바로가기는 한 줄로 (2026-12-15 Vella: 스크롤 줄이기 · 예전에는 카드가 한 줄씩): 모의고사(개인번호가 아직 없는 학생만) · 단어 게임 · 스터디 인증(문풀반 RC) · 첫 수업 미션(남았을 때만) */}
      {(() => {
        const now = (ok: (a: (typeof paid)[number]) => boolean) => paid.some((a) => a.cohort === cohort && opened(a.cohort) && ok(a));
        const tiles: { href: string; icon: string; label: string; hot?: boolean }[] = [
          ...(missionOpen && latestMission < MISSION_TOTAL ? [{ href: "/mission", icon: "clipboard", label: `첫 수업 미션 ${latestMission}/${MISSION_TOTAL}`, hot: true }] : []),
          ...(now(vocaEligible) ? [{ href: "/class/voca", icon: "reading", label: "단어 게임" }] : []),
          ...(now(studyEligible) ? [{ href: "/class/study", icon: "people", label: "스터디 인증" }] : []),
          ...(!myNo ? [{ href: "/class/scores", icon: "trophy", label: "모의고사 성적" }] : []),
        ];
        if (tiles.length === 0) return null;
        return (
          <div className="flex gap-2">
            {tiles.map((t) => (
              <Link key={t.href} href={t.href} className={`flex min-w-0 flex-1 flex-col items-center gap-1 rounded-2xl bg-white px-1.5 py-2.5 text-center shadow-[0_2px_0_#d5ecf9] ${t.hot ? "border-2 border-[#ffd23f]" : ""}`}>
                <Icon name={t.icon} size={26} />
                <span className="text-[13px] font-bold leading-tight text-sky-ink">{t.label}</span>
              </Link>
            ))}
          </div>
        );
      })()}

      {paid.some((a) => !opened(a.cohort)) && <p className="rounded-2xl bg-sky-soft px-4 py-3 text-sm text-sky-deep">강의 영상은 개강일 이후부터 열람할 수 있어요.</p>}

      {/* 카카오·구글 연결 안내: 로그인 방식이 '둘 다'·'구글·카카오만'이고 아직 연결 안 한 학생에게만 */}
      {loginInfo.providers.length > 0 && !apps.some((a) => a.account_id) && (
        <section className="card space-y-3">
          <p className="font-jua text-xl text-sky-ink">카카오·구글 계정 연결하기</p>
          <p className="text-sm text-slate-600">한 번 연결하면 다음부터 이름·비밀번호 없이 버튼 하나로 들어와요.</p>
          <SocialButtons providers={loginInfo.providers} next="/class" link />
        </section>
      )}

    </div>
  );
  return (
    <div className="stagger mx-auto max-w-[680px] space-y-6 pt-8">
      {repickApp && <PickupRepick id={repickApp.id} name={repickApp.name} month={Number(repickApp.cohort.slice(5))} picked={repickApp.pickup_date ? `${specialDay(repickApp.pickup_date)} ${repickApp.pickup_time ?? ""}`.trim() : "날짜"} minDay={repickMin} minLabel={specialDay(repickMin)} desk={DESK} />}
      <CrossInvite apps={apps} />
      <MergeInvite apps={apps} />
      {apps.some((a) => a.receipt_status === "retry") && <RemindPopup storageKey={`vella-receipt-popup:${today}`} title="수강증을 다시 올려 주세요" body={"전에 올린 사진이 YBM 수강증 화면이 아니었어요.\n안내된 수강증(파란 카드)을 확인하고 다시 올려 주세요."} href="/class/receipt" cta="수강증 다시 올리기" />}
      {apps.some((a) => a.receipt_status === "retry") && (
        <Link href="/class/receipt" className="block rounded-3xl border-2 border-red-300 bg-red-50 p-4 text-center">
          <b className="block font-jua text-xl text-red-600">안내된 수강증 확인 후 재업로드 해 주세요!</b>
          <span className="mt-1 block text-sm text-red-500">전에 올린 사진이 YBM 수강증 화면이 아니었어요. 눌러서 다시 올려 주세요 ›</span>
        </Link>
      )}
      <div className="flex items-end justify-between">
        <div>
          <p className="text-slate-500">{name}님의{myNo && <Link href="/class/scores" className="ml-2 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 align-middle text-xs font-bold text-sky-deep shadow-[0_1px_0_#d5ecf9]" aria-label="개인번호 · 모의고사 성적 보기">개인번호 <b className="tabular-nums tracking-widest text-sky-ink">{myNo}</b><span aria-hidden="true">›</span></Link>}</p>
          <h1 className="font-jua text-4xl text-sky-ink">강의실</h1>
        </div>
        <form action={studentLogout}>
          <button className="text-sm text-slate-500 underline">로그아웃</button>
        </form>
      </div>



      {expired && <p className="card !bg-slate-100 flex items-center justify-center gap-2 font-bold text-slate-600"><Icon name="book" size={24} />열람 기간이 끝났어요</p>}

      {bringBooks && (
        <div className="rounded-3xl border-2 border-yellow-300 bg-yellow-100 p-5 text-center">
          <p className="font-jua text-xl text-yellow-900"><Icon name="book" size={24} className="mr-1" />{bringBooks} 수업에 지난달 개념집 + 시작반 RC 교재를 챙겨 오세요</p>
          <p className="mt-1 text-sm text-yellow-800">이번 달은 LC 교재만 새로 받아요 (격일반 이어듣기)</p>
        </div>
      )}

      {allClosed && lastClosed && (
        <div className="rounded-3xl border-2 border-sky-main bg-white p-5 text-center">
          <p className="font-jua text-xl text-sky-ink"><Icon name="book" size={24} className="mr-1" />{Number(lastClosed.cohort.slice(5, 7))}월 강의 열람 기간이 끝났어요.</p>
          {signupMonth && (
            <>
              <p className="mt-1 text-sm text-slate-600">{signupMonth.label}은 수강 신청 후 들을 수 있어요.</p>
              <a href={`/guide/${lastClosed.kind}`} className="btn mt-3 inline-block">{signupMonth.label.replace(" 수업", "")} 수강 신청하기</a>
            </>
          )}
        </div>
      )}

      {/* '○월 수업 준비 중' 카드(PreCourseCard)가 같은 달을 보여주면 겹치지 않게 숨겨요 (수업 중인 학생의 다음 달 · 개강일 0~9시에 보여요) */}
      {[...new Map(notOpened.filter((a) => pre?.app.cohort !== a.cohort).map((a) => [a.cohort, a])).values()].map((a) => (
        <div key={`open-${a.cohort}`} className="rounded-3xl border-2 border-sky-main bg-white p-5 text-center">
          <p className="flex items-center justify-center gap-2 font-jua text-2xl text-sky-ink"><Icon name="calendar" size={30} />{Number(a.cohort.slice(5, 7))}월 강의실은 {openLabel(view.get(a.id)!.openAt!)}에 열려요</p>
          <p className="mt-1 text-sm text-slate-600">개강일 오전 9시부터 라이브 입장·지난 강의·LC 음원이 자동으로 열려요.</p>
        </div>
      ))}

      {pending.map((a) => (
        <div key={a.id} className="rounded-3xl border-2 border-amber-300 bg-amber-50 p-5 text-center">
          <p className="flex items-center justify-center gap-2 font-jua text-2xl text-amber-700"><Icon name="hourglass" size={30} />입금 확인 중이에요</p>
          <p className="mt-1 text-slate-700">확인되면 라이브 입장 버튼이 열려요.</p>
          <p className="font-jua mt-3 text-3xl text-sky-ink">{won(a.amount)}</p>
          <p className="mt-2 rounded-2xl bg-white p-3 font-bold text-sky-ink">{account || "계좌 안내 준비 중이에요"}</p>
          <p className="mt-2 text-sm text-slate-600">입금자명: <b>{a.depositor}</b> · {COURSES[a.course].label} {TRACKS[a.track]}</p>
        </div>
      ))}

      {pre && <PreCourseCard pre={pre} chat={chat} />}

      {/* 컴퓨터(1024px 이상): 왼쪽 탭·라이브·특강·오늘의 테스트 / 오른쪽 미션·안내·연결·단톡방 (휴대폰은 위아래 같은 순서) */}
      <div className="space-y-6">
      <div className="space-y-6">
      {oldApp && (
        <nav className="grid grid-cols-2 gap-1 rounded-2xl bg-white p-1 shadow-[0_2px_0_#d5ecf9]" aria-label="강의 달 고르기">
          {[newCohort, oldApp.cohort].map((c) => (
            <Link key={c} href={`/class?m=${c}`} scroll={false} aria-current={sel === c ? "page" : undefined} className={`rounded-xl py-2 text-center ${sel === c ? "bg-sky-deep text-white" : "text-sky-ink"}`}>
              <b className="block font-jua text-lg leading-tight">{Number(c.slice(5, 7))}월 {c === oldApp.cohort ? "다시 보기" : "강의"}</b>
              <span className={`text-xs ${sel === c ? "text-white/85" : "text-slate-500"}`}>{c === oldApp.cohort ? `${dayLabelKo(view.get(oldApp.id)!.until)}까지` : opened(c) ? "이번 달 수업" : "개강 전"}</span>
            </Link>
          ))}
        </nav>
      )}
      {slotTabs}

      {!looking && <>
      {liveButton}

      {/* 저절로 뜨는 안내 (2026-12-02 Vella): 아직 안 낸 숙제 · 지난 수업 결석. 수업 중인 달 · 납부 완료 · 개강 뒤에만 (lib/studentNudges.ts) */}
      {(() => {
        const a = paid.find((x) => x.cohort === cohort && opened(x.cohort));
        const schedule = a ? schedulesByClass.get(`${a.cohort}:${scheduleClassFor(a.course, a.track)}`) : null;
        if (!a || !schedule) return null;
        const nudges = studentNudges(
          studentDays(schedule.days, a.created_at).filter((d) => !schedule.holidays[d]),
          new Set(stamps.attendance.filter((x) => x.app_id === a.id).map((x) => x.day)),
          new Set(stamps.homework.filter((x) => x.app_id === a.id && !x.pending).map((x) => x.day)),
          today,
        );
        // 팝업: 중간 등록생 환영 · 1주일 넘게 결석 · 숙제 3번 연속 미제출 (2026-12-08 Vella)
        const popups = studentPopups({
          name: a.name.length > 1 ? a.name.slice(1) : a.name,
          cohort: a.cohort, appId: a.id,
          days: studentDays(schedule.days, a.created_at).filter((d) => !schedule.holidays[d]),
          opening: schedule.days.filter((d) => !schedule.holidays[d]).sort()[0] ?? "",
          attended: new Set(stamps.attendance.filter((x) => x.app_id === a.id).map((x) => x.day)),
          homework: new Set(stamps.homework.filter((x) => x.app_id === a.id && !x.pending).map((x) => x.day)),
          missionDone: latestMission >= MISSION_TOTAL,
          chat: chat?.state === "open" ? { url: chat.url, code: chat.code, month: Number(chat.cohort.slice(5, 7)) } : null,
          today,
        });
        // 지금 할 일은 한 줄만 (2026-12-30 Vella: 스티커판 가기 전이 복잡해요). 개강일은 미션 먼저, 그 뒤로는 숙제 → 미션 → 결석
        const hw = nudges.find((n) => n.kind === "homework"), gone = nudges.find((n) => n.kind === "absent");
        const ended = today > (view.get(a.id)?.end ?? "9999"); // 종강 뒤에는 재촉하지 않아요
        const mission = !ended && missionOpen && latestMission < MISSION_TOTAL ? { href: "/mission", icon: "clipboard", title: `첫 수업 미션이 남았어요 (${latestMission}/${MISSION_TOTAL})`, go: "하러 가기 ›" } : null;
        const work = hw && { href: "#sticker", icon: "homework", title: hw.title, go: "내러 가기 ↓" };
        const miss = gone && { href: "#sticker", icon: "replay", title: gone.title, go: "다시 보기 ↓" };
        const todo = today === (schedule.days.filter((d) => !schedule.holidays[d]).sort()[0] ?? "") ? mission ?? work ?? miss : work ?? mission ?? miss;
        if (!todo) return <StudentPopups items={popups} />;
        return (
          <>
            <StudentPopups items={popups} />
            <Link href={todo.href} className="flex items-center gap-2.5 rounded-2xl bg-[#fff7d6] px-4 py-3 text-[#7d6728]">
              <Icon name={todo.icon} size={24} />
              <b className="min-w-0 flex-1 text-[15px]">{todo.title}</b>
              <span className="shrink-0 text-sm font-bold opacity-80">{todo.go}</span>
            </Link>
          </>
        );
      })()}

      {audioNow && (
        <>
          <AudioPopup cohort={audioNow.a.cohort} end={audioNow.box!.period!.end} />
        </>
      )}

      {/* 특강 신청 카드는 뺐어요 (2026-12-01 Vella): 신청·확인은 특강 화면(/special)에서만 */}

      {testApp && myTests && (myTests.today.length > 0 || myTests.missed.length > 0 || myTests.next.length > 0) && (
        <section id="tests" className="scroll-mt-24 space-y-2 rounded-3xl border-2 border-[#ffd23f] bg-[#fffbea] p-4">
          {myTests.today.length > 0 && (
            // 접힌 채로 시작해요 (2026-12-15 Vella: 스크롤 줄이기). 아직 안 낸 테스트가 있으면 빨간 '아직 안 냈어요'로 알려요.
            // 2026-12-17 Vella: 강의실에서 바로 낼 수 있게 — 안 낸 테스트가 있으면 펼친 채로, 다 내면 접혀요.
            <details className="group" open={myTests.today.some((t) => !t.result)}>
              <summary className="flex cursor-pointer list-none items-center justify-between font-jua text-xl text-sky-ink">
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><Icon name="stopwatch" size={26} />오늘의 테스트 <span className="text-sm text-slate-500">· 제출 {myTests.today.filter((t) => t.result).length}/{myTests.today.length}</span></span>
                {myTests.today.some((t) => !t.result)
                  ? <span className="shrink-0 whitespace-nowrap rounded-full bg-[#e5484d] px-3 py-1 font-body text-sm font-bold text-white group-open:hidden">내러 가기 ›</span>
                  : <span className="text-sm text-slate-400 group-open:hidden">펼치기 ▾</span>}
                <span className="hidden text-sm text-slate-400 group-open:inline">접기 ▴</span>
              </summary>
              <div className="mt-2 space-y-2">
                {myTests.today.map((t) => (
                  <TestForm key={`${t.spec.kind}${t.spec.no}`} appId={testApp.id} day={t.day} kind={t.spec.kind} no={t.spec.no} label={`${TEST_LABEL[t.spec.kind]} ${t.spec.no}`} questions={t.spec.questions}
                    existing={t.result ? { score: t.result.score, wrong: t.result.wrong, late: t.result.late } : null} />
                ))}
                <p className="text-xs text-slate-500">오늘 23:59까지 제출하고 고칠 수 있어요.</p>
              </div>
            </details>
          )}
          {myTests.next.length > 0 && !myTests.today.some((t) => !t.result) && (
            // 오늘 테스트를 다 낸 학생에게만 열려요 (2026-12-17 Vella: 내일 칸이 함께 보여 헷갈려요). 오늘 테스트가 없는 날은 그대로 보여요.
            // 다음 수업일 테스트 미리 내기 (접어 두고 필요할 때 펼쳐요)
            <details className="group rounded-2xl bg-white/60 px-3 py-2">
              <summary className="flex cursor-pointer list-none items-center justify-between font-jua text-lg text-sky-ink">
                <span className="inline-flex flex-wrap items-center gap-1.5"><Icon name="arrowRight" size={20} />다음 수업 테스트 미리 내기 <span className="text-sm text-slate-500">· {specialDay(myTests.next[0].day)} · 제출 {myTests.next.filter((t) => t.result).length}/{myTests.next.length}</span></span>
                <span className="text-sm text-slate-400 group-open:hidden">펼치기 ▾</span>
                <span className="hidden text-sm text-slate-400 group-open:inline">접기 ▴</span>
              </summary>
              <div className="mt-2 space-y-2">
                {myTests.next.map((t) => (
                  <TestForm key={`${t.spec.kind}${t.spec.no}`} appId={testApp.id} day={t.day} kind={t.spec.kind} no={t.spec.no} label={`${TEST_LABEL[t.spec.kind]} ${t.spec.no}`} questions={t.spec.questions}
                    existing={t.result ? { score: t.result.score, wrong: t.result.wrong, late: t.result.late } : null} />
                ))}
                <p className="text-xs text-slate-500">결석 예정이거나 미리 풀었다면 여기서 내 주세요. {specialDay(myTests.next[0].day)} 23:59까지 고칠 수 있어요.</p>
              </div>
            </details>
          )}
          <Link href="/class/tests" className="flex items-center justify-between rounded-2xl bg-white px-4 py-3 text-sm font-bold text-sky-ink">
            <span className="inline-flex items-center gap-1.5">{myTests.missed.length > 0 && <><Icon name="clock" size={18} />밀린 테스트 {myTests.missed.length}개 · </>}<Icon name="chart" size={18} />내 점수 기록</span>
            <span className="text-sky-main">›</span>
          </Link>
        </section>
      )}

      {apps.filter((a) => isDeskPickup(a) && a.status === "paid").map((a) => (
        <BookReceived key={a.id} id={a.id} when={a.pickup_date ? `${specialDay(a.pickup_date)} ${a.pickup_time ?? ""}` : undefined} />
      ))}
      {/* 수령 희망일이 됐는데 아직 인증하지 않은 학생: 하루에 한 번 팝업 (보기 전용 중에는 안 떠요) */}
      {apps.filter((a) => isDeskPickup(a) && a.status === "paid" && deskMinDay(a.cohort, today) === today && (!a.pickup_date || a.pickup_date <= today)).slice(0, 1).map((a) => (
        <BookReceivedPopup key={a.id} id={a.id} desk={DESK} today={today} when={a.pickup_date ? `${specialDay(a.pickup_date)} ${a.pickup_time ?? ""}` : undefined} />
      ))}

      </>}
      {showGift && cohort && <GiftDraw initial={myDraw} month={Number(cohort.slice(5, 7))} channelUrl={kakaoChannel} />}

      {/* 단톡방 카드는 강의실에서 뺐어요 (2026-12-02 Vella). 학생 첫 화면에는 그대로 있어요 */}

      </div>
      </div>

      {[...mainApps, null, ...pastApps].map((a) => {
        if (!a) return looking ? null : <div key="below">{below}</div>;
        // 강의 목록은 고른 시간대(☀️/🌙) 강의만 보여요. 구분 없는 예전 강의는 둘 다에 보여요.
        // 열람 기간이 지난 신청은 강의 목록을 보여주지 않아요 (스티커판 등 기록은 보기만)
        const mine = viewable(a) ? lectures.filter((l) => covers(a, l, classDays) && (crossMonth(a.cohort) && a.slot ? slotOpen(a, l, myMoves, today) : !l.slot || l.slot === tab)) : [];
        const w = view.get(a.id);
        const phase = w ? viewPhase(w.end, w.until, today) : "before";
        const past = pastApps.includes(a);
        const section = (
          <section key={a.id} className="card !px-1.5 !pt-2 max-sm:-mx-2.5 sm:!px-6">{/* 휴대폰: 상자가 여러 겹이라 겹마다 양옆 여백을 줄여요 (2026-12-04 Vella: 한눈에 안 들어와요) */}
            {/* 스티커판 제목에 월·반이 있어서, 여러 신청이 함께 보일 때만 */}
            {(past || mainApps.length > 1) && <div className="mt-3 px-2 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-sky-main px-3 py-1 text-sm font-bold text-sky-ink">{cohortLabel(a.cohort)}</span>
              <h2 className="font-jua text-2xl text-sky-ink">
                {COURSES[a.course].label} {TRACKS[a.track]}
              </h2>
            </div>}
            {/* 컴퓨터: 왼쪽 스티커판(휴대폰 크기 그대로, 이미지 저장용) / 오른쪽 LC 음원·지난 강의. 휴대폰은 음원 → 스티커판 → 강의 순서 그대로 */}
            <div className="lg:mt-2">
            <div>
            <div id="sticker" className="scroll-mt-20" />
            {(() => {
              const klass = scheduleClassFor(a.course, a.track);
              const schedule = schedulesByClass.get(`${a.cohort}:${klass}`)!;
              return <StickerBoard
                appId={a.id}
                name={a.name}
                cohort={a.cohort}
                className={`${COURSES[a.course].label} ${TRACKS[a.track]}`}
                klass={klass}
                scheduleDays={studentDays(schedule.days, a.created_at)}
                earlierDays={(() => { const mine = new Set(studentDays(schedule.days, a.created_at)); return schedule.days.filter((d) => !mine.has(d) && !schedule.holidays[d]); })()}
                holidays={schedule.holidays}
                attendance={stamps.attendance.filter((stamp) => stamp.app_id === a.id)}
                audio={Object.fromEntries(stamps.homework.filter((h) => h.app_id === a.id && h.audios?.length).map((h) => [h.day, (h.audios ?? []).flatMap((x) => { const url = hwUrls.get(x.path); return url ? [{ n: x.n, url, secs: x.secs }] : []; })]))}
                waiting={Object.fromEntries(stamps.homework.filter((h) => h.app_id === a.id && h.pending).map((h) => [h.day, h.pending!]))}
                homework={stamps.homework.filter((stamp) => stamp.app_id === a.id && !stamp.pending).map(({ day, created_at, stamp }) => ({ day, created_at, stamp: stamp ?? null }))}
                cafeUrl={cafeUrl}
                today={today}
                welcome={missionCount(missionFor(a.id, missions), a.cohort) === missionTotal(a.cohort)}
                dayNos={dayNoByApp.get(a.id) ?? {}}
                posts={postsFor(a).posts}
                hwNotes={postsFor(a).notes}
                track={a.track}
                answers={answersByApp.get(a.id) ?? []}
                photos={photosFor(a.id)}
                lectures={viewable(a) ? mine
                  // 속성반: LC는 시작반·문풀반에 같은 수업이 한 번씩 올라가 있어 두 번 보여요 → 같은 날 · 같은 시간대 LC는 하나만
                  .filter((l, i, all) => a.course !== "intensive" || l.part !== "lc" || all.findIndex((x) => x.part === "lc" && lectureDay(x) === lectureDay(l) && x.slot === l.slot) === i)
                  .map((l) => ({ id: l.id, day: lectureDay(l), title: studentLectureTitle(l.title, a.course === "intensive"), tag: l.slot ? TIME_SLOTS[l.slot] : PARTS[l.part] })) : []}
              />;
            })()}
            </div>
            <div>
            {(() => {
              const box = audioBoxes.get(a.id);
              if (!box?.period || today > box.period.end) return null;
              const [, m, d] = box.period.end.split("-").map(Number);
              const left = dayDiff(today, box.period.end);
              if (today < box.period.start || !opened(a.cohort)) {
                const [, sm, sd] = box.period.start.split("-").map(Number);
                const openAt = opensAt.get(a.cohort);
                const from = today < box.period.start || !openAt ? `${sm}/${sd}` : openLabel(openAt);
                return <p className="mt-4 rounded-2xl bg-sky-soft p-4 text-sm text-slate-600"><Icon name="headphones" size={20} className="mr-1" />LC 음원은 {from}부터 종강일({m}/{d})까지 받을 수 있어요.</p>;
              }
              return (
                // LC 음원은 자료실(/class/files)로 옮겼어요 (2026-12-15 Vella). 강의실에는 가는 길 한 줄만
                <Link id="lc-audio" href="/class/files" className="mt-4 flex items-center justify-between gap-2 rounded-2xl bg-sky-soft px-4 py-3">
                  <span className="flex items-center gap-1.5 font-bold text-sky-ink"><Icon name="headphones" size={22} />LC 음원 {box.list.length}개 <span className={`text-xs font-normal ${left <= 3 ? "font-bold text-red-500" : "text-slate-500"}`}>· {m}/{d}까지</span></span>
                  <span className="shrink-0 text-sm font-bold text-sky-deep">자료실에서 받기 ›</span>
                </Link>
              );
            })()}
            </div>
            <div className="lg:col-start-2 lg:row-start-2">
            {phase === "extended" && w && (
              <div className="mt-6 rounded-2xl bg-emerald-50 p-3 text-center text-sm">
                <p className="font-bold text-emerald-700"><Icon name="book" size={20} className="mr-1" />{Number(a.cohort.slice(5, 7))}월 강의는 {dayLabelKo(w.until)}까지 볼 수 있어요{!hasNextOf(a) && ` · ${Number(shiftMonth(a.cohort, 1).slice(5, 7))}월 수업도 함께해요!`}</p>
                {!hasNextOf(a) && <a href={`/guide/${a.kind}`} className="btn mt-2 inline-block !py-2 !text-sm">{Number(shiftMonth(a.cohort, 1).slice(5, 7))}월 수강 신청하기</a>}
              </div>
            )}
            {/* 강의는 스티커판 달력에서 날짜(DAY)를 눌러 봐요. 전체 목록은 두지 않아요 (2026-11-29 Vella: 복잡하지 않게) */}
            </div>
            </div>
          </section>
        );
        if (!past) return section;
        return (
          <details key={a.id} className="group">
            <summary className="flex cursor-pointer list-none items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-[0_2px_0_#d5ecf9] [&::-webkit-details-marker]:hidden">
              <Icon name="book" size={24} />
              <b className="min-w-0 flex-1 text-[15px] text-sky-ink">{Number(a.cohort.slice(5, 7))}월 {COURSES[a.course].label} 내 기록</b>
              <span className="text-sm text-slate-400 group-open:hidden">펼치기 ▾</span><span className="hidden text-sm text-slate-400 group-open:inline">접기 ▴</span>
            </summary>
            <div className="mt-3">{section}</div>
          </details>
        );
      })}

      <AddToHome />
      <NoticePopupHost />
      <StudentTabBar />
    </div>
  );
}
