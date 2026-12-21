"use client";

import SayWord from "@/components/SayWord";
import HomeworkUpload from "./HomeworkUpload";
import HomeworkRecord from "./HomeworkRecord";
import SolveRequest from "./SolveRequest";
import NaverAppLink from "@/components/NaverAppLink";
import { homeworkSections, linkOf, sectionsForTrack, answerLabel, photoLimit, LC_NOTE, hasRecording, recLabel, recordingsDone, REC_COUNT, REC_MIN_SECS } from "@/lib/homeworkFormat";
import IconText from "@/components/IconText";
import Icon from "@/components/Icon";
import { startTransition, useEffect, useMemo, useRef, useState } from "react";
import { cancelMyHomeworkDone, markHomeworkDone, replyToPhotoComment } from "@/app/actions";
import { dayNumberLabel, homeworkAssignmentDays, isHomeworkStickerEligible, weekDaysFor, type ScheduleClass } from "@/lib/schedule";
import Cloud from "@/components/Cloud";
import { boardStatus } from "@/lib/stickerComplete";

// 스티커판 이미지 저장 글꼴 (사이트 글꼴과 같은 Pretendard, 2026-11 새 디자인)
const CANVAS_FONT = "'Pretendard Variable', Pretendard, sans-serif";

type StampAttendance = { day: string };

export default function StickerBoard({
  appId,
  name,
  cohort,
  className: _className,
  klass,
  scheduleDays,
  earlierDays = [],
  holidays,
  attendance,
  homework,
  today,
  welcome,
  readOnly = false,
  lectures = [],
  dayNos = {},
  posts = {},
  photos = {},
  track = "all",
  answers = [],
  hwNotes = {},
  audio = {},
  waiting = {},
}: {
  appId: string;
  name: string;
  cohort: string;
  className: string;
  klass: ScheduleClass;
  scheduleDays: string[];
  earlierDays?: string[]; // 중간 등록생: 등록 전에 지나간 우리 반 수업일 — 강의만 다시 볼 수 있어요 (출석·숙제 스티커는 없음, 2026-12-03 Vella)
  holidays: Record<string, string>;
  attendance: StampAttendance[];
  homework: { day: string; created_at: string; stamp?: string | null }[]; // stamp = 쌤이 찍은 '참 잘했어요' 도장
  cafeUrl?: string; // 예전 카페 숙제 주소 (이제 안 써요: 숙제는 사이트에서 사진으로 내요)
  posts?: Record<string, { label: string; body: string; images?: string[]; voca?: { no: number; items: [string, string, number?][] }; extra?: { name: string; items: [string, string, number?][] }; ask?: { course: string; day: string; items: { key: string; nos: number[] }[]; sent: Record<string, number[]> } }[]>; // 날짜 → 쌤이 올린 숙제 글
  photos?: Record<string, { url: string; pins: { id?: string; x: number; y: number; body: string; reply?: string | null }[] }[]>; // 날짜 → 내가 낸 숙제 사진 + 쌤 코멘트(사진 위 번호 핀)
  answers?: { label: string; url: string; course?: string }[]; // 답안 확인 링크 (반별 블로그 글, [출석·숙제]에서 저장)
  audio?: Record<string, { n: number; url: string; secs: number }[]>; // 날짜 → 내가 낸 녹음 숙제 1번~4번 (SQL 111 · 114)
  waiting?: Record<string, "audio" | "photo">; // 날짜 → 녹음 숙제가 있는 날 아직 덜 낸 것 (audio = 녹음 4개가 덜 모임 · photo = 녹음은 다 냈고 사진이 없음) — 사진 + 녹음 4개를 모두 내야 별
  hwNotes?: Record<string, string>; // 날짜 → 숙제 글이 아직 없을 때 안내 (격일반: 'DAY n 수업 후 공개됩니다')
  track?: string; // 수강 과정 (rc·lc 단과는 자기 과목 숙제만 보여요) // 날짜 → 내가 낸 숙제 사진 주소
  today: string;
  welcome: boolean;
  readOnly?: boolean; // 관리자 화면: 학생 스티커판을 보기만 해요 (숙제 버튼 없음)
  // 이 학생이 볼 수 있는 강의 (권한·열람 기간·격일반 회차까지 서버에서 거른 것). 달력에서 날짜를 누르면 그날 강의가 나와요.
  lectures?: { id: string; day: string; title: string; tag: string }[];
  dayNos?: Record<string, number>; // 날짜 → DAY 번호 (일정표의 주 4일 수업일 순서)
}) {
  const [newBadges, setNewBadges] = useState<string[]>([]);
  const [newStickers, setNewStickers] = useState<string[]>([]);
  const weeks = useMemo(() => weekDaysFor(cohort, [...earlierDays, ...scheduleDays]), [cohort, earlierDays, scheduleDays]); // 앞달 말 개강(예: 12월반 11/30)도 달력에
  const lessonDays = useMemo(() => new Set(scheduleDays), [scheduleDays]);
  const earlySet = useMemo(() => new Set(earlierDays), [earlierDays]);
  const attendanceByDay = useMemo(() => new Map(attendance.map((item) => [item.day, item])), [attendance]);
  const [recPick, setRecPick] = useState<number | null>(null); // 녹음 숙제: 고른 번호 (순서 없이 낼 수 있어요)
  const homeworkByDay = useMemo(() => new Map(homework.map((item) => [item.day, item])), [homework]);
  // 마지막 수업일은 숙제 없이 출석만 해요
  const homeworkAssignments = useMemo(() => {
    const all = homeworkAssignmentDays(scheduleDays);
    return all.filter((day) => day <= today && day !== all.at(-1));
  }, [scheduleDays, today]);
  const homeworkBox = useRef<HTMLDivElement>(null);
  // 달력에서 수업 날짜를 누르면 아래 숙제 칸에서 그 날짜를 골라요.
  // 2026-11-29 Vella: 달력에서 날짜를 누르면 그날 강의와 숙제를 바로 아래에서 봐요 (다른 곳으로 스크롤하지 않아요)
  const [selectedDay, setSelectedDay] = useState("");
  const [openPhoto, setOpenPhoto] = useState<string | null>(null); // 크게 보는 내 숙제 사진 (쌤 코멘트 확인)
  function pickHomeworkDay(day: string) {
    setSelectedDay(day);
    homeworkBox.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
  // 고른 날이 없으면 오늘(수업일이면) 또는 가장 최근 수업일
  const pastLessonDays = useMemo(() => [...earlierDays, ...scheduleDays].sort().filter((d) => d <= today), [earlierDays, scheduleDays, today]);
  const panelDay = selectedDay && pastLessonDays.includes(selectedDay) ? selectedDay : pastLessonDays.at(-1) ?? "";
  const dayLectures = useMemo(() => lectures.filter((l) => l.day === panelDay), [lectures, panelDay]);
  const dayLabel = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}(${"일월화수목금토"[new Date(`${d}T00:00:00Z`).getUTCDay()]})`;
  // 숙제는 따로 칸을 두지 않고 '그날 칸'(DAY n) 안에서 강의 아래에 보여요 (2026-11-30 Vella). 마지막 수업일은 숙제 없음.
  const homeworkTargetDay = homeworkAssignments.includes(panelDay) ? panelDay : "";
  const selectedHomework = homeworkByDay.get(homeworkTargetDay);
  const dayPosts = (posts[homeworkTargetDay] ?? []).filter((x) => sectionsForTrack(homeworkSections(x.body), track).length > 0 || x.images?.length);
  const dayPhotos = photos[homeworkTargetDay] ?? [];
  const dayAudio = audio[homeworkTargetDay] ?? [];
  const audioDone = recordingsDone(dayAudio);
  const dayWaiting = waiting[homeworkTargetDay];
  const needAudio = dayPosts.some((x) => hasRecording(x.body, track)); // LC에 녹음 숙제가 있는 날: 사진 + 녹음 둘 다 내야 별
  // 답안 확인 버튼: 번호를 고르는 글이 있으면 그 글의 번호 동그라미 바로 아래에 (2026-12-04 Vella), 없으면 숙제 칸 위에
  const answersInPost = new Set(dayPosts.filter((x) => (x.ask?.items.length ?? 0) > 0).flatMap((x) => answers.filter((y) => y.course === x.ask!.course).map((y) => y.url)));
  const cancelForm = (
    <form action={cancelMyHomeworkDone}>
      <input type="hidden" name="app_id" value={appId} />
      <input type="hidden" name="day" value={homeworkTargetDay} />
      <button className="rounded-full px-3 py-1 text-xs text-[#a7741a]/70 underline underline-offset-2">제출 취소</button>
    </form>
  );
  // 녹음 1번~4번 (스크롤이 길어지지 않게, 2026-12-16 Vella): 낸 번호는 한 줄(눌러서 듣기·다시 녹음), 안 낸 번호는 '다음 번호' 하나만 녹음 버튼 — 보기 전용이면 버튼 없음
  const leftRecs = Array.from({ length: REC_COUNT }, (_, i) => i + 1).filter((n) => !dayAudio.some((x) => x.n === n));
  const nextRec = recPick != null && leftRecs.includes(recPick) ? recPick : leftRecs[0]; // 순서 없이: 안 낸 번호 칩에서 고른 번호 (기본은 가장 앞 번호)
  const recSlots = (
    <div className="space-y-1.5">
      {dayAudio.length > 0 && (
        <div className="flex flex-wrap justify-center gap-1.5">
          {[...dayAudio].sort((x, y) => x.n - y.n).map((mine) => (
            <details key={mine.n} className="group rounded-xl bg-[#fff8dc] px-2.5 py-1.5 open:w-full">
              <summary className="cursor-pointer list-none text-xs font-bold text-[#a7741a] [&::-webkit-details-marker]:hidden">{mine.n}번 <span className="text-emerald-600">냈어요</span> · {recLabel(mine.secs)} <span className="font-normal underline underline-offset-2 group-open:hidden">듣기</span></summary>
              <audio controls preload="none" src={mine.url} className="mx-auto mt-1.5 h-9 w-full max-w-[20rem]" />
              {!readOnly && <div className="mt-0.5"><HomeworkRecord appId={appId} day={homeworkTargetDay} n={mine.n} again /></div>}
            </details>
          ))}
        </div>
      )}
      {nextRec && (readOnly
        ? <p className="text-xs text-slate-400">{nextRec}번부터 아직 안 냈어요</p>
        : <>
            {leftRecs.length > 1 && (
              <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs text-[#a7741a]">
                <span>녹음할 번호</span>
                {leftRecs.map((n) => <button key={n} type="button" onClick={() => setRecPick(n)} aria-pressed={n === nextRec} className={`h-8 min-w-8 rounded-full px-2 font-bold ${n === nextRec ? "bg-[#5a3b00] text-white" : "bg-white text-[#a7741a] ring-1 ring-[#ffe58a]"}`}>{n}번</button>)}
              </div>
            )}
            <HomeworkRecord key={`${homeworkTargetDay}-${nextRec}`} appId={appId} day={homeworkTargetDay} n={nextRec} />
            <p className="text-xs text-[#a7741a]">{REC_COUNT}개 중 {dayAudio.length}개 냄 · 녹음마다 {REC_MIN_SECS}초 이상 · 녹음 중에는 화면을 끄지 마세요</p>
            {/* 쉐도잉 녹음: 음원을 틀어 둔 채로 함께 녹음 (2026-12-16 Vella) — 길어지지 않게 접어 둬요 */}
            <details className="rounded-xl bg-[#fff8dc] px-2.5 py-1.5 text-left text-xs leading-relaxed text-[#7a5a12]">
              <summary className="cursor-pointer text-center font-bold text-[#a7741a]">음원은 다른 기기로 틀어 주세요 · 방법 보기</summary>
              <ol className="mt-1.5 list-decimal space-y-1 pl-4">
                <li><b>음원은 다른 기기</b>(노트북 · 태블릿 · 다른 휴대폰)로 틀어 주세요. 이 휴대폰은 녹음만 해요.</li>
                <li>음원을 <b>스피커로</b> 틀어 놓고 따라 말하면서 녹음해요. 음원 소리와 내 목소리가 함께 녹음돼요.</li>
                <li>이어폰으로 들으면 음원 소리는 녹음되지 않고 <b>내 목소리만</b> 녹음돼요. 스피커로 틀어 주세요.</li>
              </ol>
            </details>
          </>)}
    </div>
  );
  const answerBox = (list: { label: string; url: string }[]) => list.length === 0 ? null : (
    <div className="mb-2">
                  <div className="flex flex-wrap gap-1.5">
                    {list.map((x) => <NaverAppLink key={x.url} href={x.url} className="inline-flex flex-1 items-center justify-center gap-1 rounded-2xl bg-white px-3 py-2.5 font-jua text-[15px] text-[#1f5a80] ring-2 ring-[#bfe3f7]"><Icon name="book" size={20} />{x.label} ↗</NaverAppLink>)}
                  </div>
                  {/* 답안 글은 네이버 블로그 '서로이웃 공개'라 네이버에 로그인돼 있어야 열려요 (2026-12-03 Vella: '비공개 게시글' 문의) */}
                  {list.some((x) => /naver\.com/.test(x.url)) && (
                    <details className="mt-1.5 text-center text-xs text-[#5b88a6]">
                      <summary className="cursor-pointer list-none underline underline-offset-2">‘비공개 게시글’이라고 나오나요?</summary>
                      <ol className="mt-1.5 space-y-1 rounded-xl bg-white/70 px-3 py-2 text-left leading-relaxed">
                        <li>1. 답안 글은 Vella쌤 블로그와 <b>서로이웃</b>인 수강생에게만 보여요.</li>
                        <li>2. 휴대폰에서는 버튼을 누르면 <b>네이버 앱</b>으로, 컴퓨터에서는 <b>네이버 로그인</b> 화면으로 열려요. 서로이웃을 신청한 아이디로 로그인해요.</li>
                        <li>3. 앱으로 안 열리면 버튼을 길게 눌러 <b>링크 복사</b> → 네이버 앱 검색창에 붙여 넣어 열어요.</li>
                        <li>4. 아직 서로이웃이 아니라면 첫 수업 미션의 블로그 서로이웃을 먼저 신청해요(쌤이 수락하면 보여요).</li>
                      </ol>
                    </details>
                  )}
                </div>
  );
  const hwMax = photoLimit(dayPosts.map((x) => x.body), track); // 그날 '제출하기' 수만큼 (3~8장)
  // 개강일(그 반 첫 수업일)은 숙제가 따로 없어서 [숙제 확인]을 누르기만 해도 별을 붙여요.
  // 2026-12-08 Vella: 개강일에만 — 중간 등록생의 첫날은 다른 학생처럼 사진을 올려요.
  const openingDay = useMemo(() => [...earlierDays, ...scheduleDays].sort()[0] ?? "", [earlierDays, scheduleDays]);
  const firstLessonSelected = homeworkTargetDay !== "" && homeworkTargetDay === openingDay;
  const selectedHomeworkHasSticker = selectedHomework ? isHomeworkStickerEligible(homeworkTargetDay, selectedHomework.created_at) : false;
  const homeworkDays = useMemo(() => new Set(homework.filter((item) => isHomeworkStickerEligible(item.day, item.created_at)).map((item) => item.day)), [homework]);
  // 완성 기준: 출석 전부(지각 포함) + 마지막 수업일을 뺀 숙제 전부 (lib/stickerComplete.ts)
  const status = boardStatus(scheduleDays, attendance, homework, today);
  const lastDay = status.last;
  const total = status.total;
  const homeworkTotal = status.hwTotal;
  const attendanceCount = status.attended;
  const homeworkCount = status.hw;
  const stickerCount = attendanceCount + homeworkCount;
  const alternating = klass.endsWith("-mw") || klass.endsWith("-tt");
  const stickerGoal = alternating ? 10 : 20;
  const complete = status.complete;
  const monthNumber = Number(cohort.slice(5));
  const monthName = `${monthNumber}월`;
  const firstName = name.length > 1 ? name.slice(1) : name;
  const [year, month] = cohort.split("-").map(Number);
  const startDate = scheduleDays[0] ? `${Number(scheduleDays[0].slice(5, 7))}/${Number(scheduleDays[0].slice(8, 10))}` : `${monthNumber}/1`;
  const displayClass = klass === "start-all" ? "시작반 종합"
    : klass === "start-mw" ? "시작반 격일 (월·수)"
      : klass === "start-tt" ? "시작반 격일 (화·목)"
        : klass === "solve-all" ? "문풀반 종합"
          : klass === "solve-mw" ? "문풀반 격일 (월·수)"
            : klass === "solve-tt" ? "문풀반 격일 (화·목)" : "속성반";
  const classSummary = `${displayClass} · ${startDate} 개강 · 총 ${total}회`;
  const badgeStates = [
    { id: "welcome", title: "웰컴", count: welcome ? "미션 완료" : "첫 수업 미션", earned: welcome, icon: "welcome" as const, color: "#e8f8ef" },
    { id: "attendance", title: "출석", count: `${attendanceCount}/${total}`, earned: attendanceCount > 0, icon: "cloud" as const, color: "#d9f0fd" },
    { id: "homework", title: "숙제", count: `${homeworkCount}/${homeworkTotal}`, earned: homeworkCount > 0, icon: "star" as const, color: "#fff3c4" },
    { id: "stickers", title: `스티커 ${stickerGoal}개`, count: `${Math.min(stickerCount, stickerGoal)}/${stickerGoal}`, earned: stickerCount >= stickerGoal, icon: "medal" as const, color: "#ffe1ea" },
    { id: "course", title: `${monthNumber}월 강의`, count: `${attendanceCount}/${total}`, earned: complete, icon: "rainbow" as const, color: "linear-gradient(135deg,#ffd6e0,#fff1b8,#cdeffd,#d9d2ff)" },
  ];

  useEffect(() => {
    try {
      const badgeKey = `vella-badges:${appId}:${cohort}`;
      const storedBadges: unknown = JSON.parse(localStorage.getItem(badgeKey) ?? "[]");
      const seenBadges = new Set(Array.isArray(storedBadges) ? storedBadges.filter((v): v is string => typeof v === "string") : []);
      const freshlyEarned = badgeStates.filter((badge) => badge.earned && !seenBadges.has(badge.id)).map((badge) => badge.id);
      badgeStates.filter((badge) => badge.earned).forEach((badge) => seenBadges.add(badge.id));
      localStorage.setItem(badgeKey, JSON.stringify([...seenBadges]));
      setNewBadges(freshlyEarned);

      const stickerKey = `vella-stickers:${appId}:${cohort}`;
      const storedStickers: unknown = JSON.parse(localStorage.getItem(stickerKey) ?? "[]");
      const seenStickers = new Set(Array.isArray(storedStickers) ? storedStickers.filter((v): v is string => typeof v === "string") : []);
      const homeworkSubmittedToday = homework.filter((item) => new Date(Date.parse(item.created_at) + 9 * 60 * 60 * 1000).toISOString().slice(0, 10) === today && isHomeworkStickerEligible(item.day, item.created_at)).map((item) => `${item.day}:homework`);
      const presentToday = [attendanceByDay.has(today) ? `${today}:attendance` : "", ...homeworkSubmittedToday].filter(Boolean);
      setNewStickers(presentToday.filter((key) => !seenStickers.has(key)));
      presentToday.forEach((key) => seenStickers.add(key));
      localStorage.setItem(stickerKey, JSON.stringify([...seenStickers]));
    } catch {
      setNewBadges([]);
      setNewStickers([]);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appId, cohort, today, attendanceCount, homeworkCount, welcome]);

  const downloadBoard = async () => {
    await document.fonts.ready;
    // 저장 이미지 글꼴(Pretendard)은 글자 묶음별로 나눠 받아요 → 그릴 글자를 미리 불러와요 (실패해도 기본 글꼴로 저장)
    const canvasText = [`${firstName}의 ${monthName} 스티커판`, classSummary, displayClass, ...Object.values(holidays), "0123456789 출석 숙제 강의 완주 토익의 시작 @vella_toeic"].join(" ");
    await Promise.all([document.fonts.load(`800 40px ${CANVAS_FONT}`, canvasText), document.fonts.load(`500 34px ${CANVAS_FONT}`, classSummary)]).catch(() => undefined);
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const fullGradient = ctx.createLinearGradient(0, 0, 0, 1920);
    if (complete) {
      fullGradient.addColorStop(0, "#ffd9e4");
      fullGradient.addColorStop(0.35, "#fff3c4");
      fullGradient.addColorStop(0.7, "#d6f1ff");
      fullGradient.addColorStop(1, "#fff");
    } else {
      fullGradient.addColorStop(0, "#bfe6fb");
      fullGradient.addColorStop(0.6, "#e9f7ff");
      fullGradient.addColorStop(1, "#fff");
    }
    ctx.fillStyle = fullGradient;
    ctx.fillRect(0, 0, 1080, 1920);
    drawStoryCloud(ctx, -40, 250, 135, "rgba(255,255,255,.7)");
    drawStoryCloud(ctx, 810, 600, 120, "rgba(255,255,255,.7)");
    drawStoryCloud(ctx, 800, 1500, 135, "rgba(255,255,255,.7)");
    ctx.textAlign = "center";
    ctx.fillStyle = "#1f5a80";
    ctx.font = `800 72px ${CANVAS_FONT}`;
    ctx.fillText(`${firstName}의 ${monthName} 스티커판`, 540, 210);
    ctx.fillStyle = "#5b88a6";
    ctx.font = `500 34px ${CANVAS_FONT}`;
    ctx.fillText(classSummary, 540, 275);

    const cols = 5;
    const colGap = 18;
    const side = 76;
    const contentWidth = 1080 - side * 2;
    const cellWidth = (contentWidth - colGap * (cols - 1)) / cols;
    const gridTop = 365;
    const cellHeight = 138;
    const rowGap = 14;
    const gridRows = weeks.length;
    roundRect(ctx, side, gridTop - 20, contentWidth, gridRows * cellHeight + (gridRows - 1) * rowGap + 40, 44, "#fff", "#cde8f8", 4);
    weeks.forEach((week, row) => week.forEach((day, col) => {
      if (!day) return;
      const x = side + col * (cellWidth + colGap);
      const y = gridTop + row * (cellHeight + rowGap);
      const isLesson = lessonDays.has(day);
      const isHoliday = !!holidays[day];
      ctx.fillStyle = isLesson ? "#fff" : "#f4fbff";
      roundRect(ctx, x, y, cellWidth, cellHeight, 26, ctx.fillStyle, isLesson ? "#c9e4f5" : "transparent", 2, isLesson ? [10, 8] : []);
      ctx.textAlign = "center";
      ctx.font = `800 36px ${CANVAS_FONT}`;
      ctx.fillStyle = isHoliday ? "#e5707e" : isLesson ? "#5b88a6" : "#c6dceb";
      ctx.fillText(dayNumberLabel(day, cohort), x + cellWidth / 2, y + 51);
      if (isLesson) {
        const att = attendanceByDay.get(day);
        const homeworkDone = homeworkDays.has(day);
        if (att) drawStoryCloud(ctx, x + cellWidth / 2 - 49, y + 71, 42, "#79c6ef", true);
        else drawStoryCircle(ctx, x + cellWidth / 2 - 45, y + 104, 13);
        if (homeworkDone) drawStoryStar(ctx, x + cellWidth / 2 + 10, y + 78, 48);
        else drawStoryCircle(ctx, x + cellWidth / 2 + 25, y + 104, 13);
      } else if (isHoliday) {
        ctx.font = `800 22px ${CANVAS_FONT}`;
        ctx.fillText(holidays[day], x + cellWidth / 2, y + 91);
      }
    }));

    if (complete) {
      ctx.textAlign = "center";
      ctx.fillStyle = "#e0567a";
      ctx.font = `800 58px ${CANVAS_FONT}`;
      ctx.fillText(`${monthName} 강의 완주!`, 540, 1395);
      drawStoryStar(ctx, 540 - ctx.measureText(`${monthName} 강의 완주!`).width / 2 - 70, 1340, 56);
      drawStoryStar(ctx, 540 + ctx.measureText(`${monthName} 강의 완주!`).width / 2 + 14, 1340, 56);
    }
    ctx.textAlign = "center";
    ctx.fillStyle = "#1f5a80";
    ctx.font = `800 44px ${CANVAS_FONT}`;
    ctx.fillText(`출석 ${attendanceCount}`, 390, 1515);
    ctx.fillText(`숙제 ${homeworkCount}`, 720, 1515);
    drawStoryCloud(ctx, 390 - ctx.measureText(`출석 ${attendanceCount}`).width / 2 - 72, 1474, 60, "#79c6ef");
    drawStoryStar(ctx, 720 - ctx.measureText(`숙제 ${homeworkCount}`).width / 2 - 62, 1474, 50);
    ctx.font = `800 42px ${CANVAS_FONT}`;
    ctx.fillText(displayClass, 540, 1600);
    ctx.font = `800 38px ${CANVAS_FONT}`;
    ctx.fillStyle = "#2b8fc7";
    ctx.fillText("토익의 시작", 540, 1770);
    ctx.font = `800 30px ${CANVAS_FONT}`;
    ctx.fillStyle = "#7aa3bd";
    ctx.fillText("@vella_toeic", 540, 1815);
    drawStoryCloud(ctx, 540 + ctx.measureText("@vella_toeic").width / 2 + 10, 1790, 40, "#9fd8f5");

    const link = document.createElement("a");
    link.download = `${firstName}_${cohort}_sticker-board.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  return (
    <section className="sticker-phone relative mx-auto mt-4 w-full max-w-[390px] lg:max-w-[640px] overflow-hidden rounded-[32px] border-[4px] sm:border-[10px] border-white bg-[#eef8fe] shadow-[0_18px_40px_rgba(31,90,128,.18)]">
      {complete && <Confetti />}
      <header className="relative z-[1] flex items-center justify-between border-b border-[#cfe9f8] bg-[#eef8fe]/95 px-4 py-3">
        <div>
          <small className="block font-jua text-[11px] text-[#7aa3bd]">토익의 시작</small>
          <strong className="inline-flex items-center gap-1 font-jua text-[21px] font-normal text-[#1f5a80]">vella_toeic <Cloud className="h-5 w-auto fill-sky-main" /></strong>
        </div>
        <span className="rounded-full bg-[#9fd8f5] px-3 py-2 text-[13px] font-bold text-[#1f5a80]">강의실</span>
      </header>

      <main className="relative z-[1] px-1.5 pb-[22px] pt-[18px] sm:px-[14px] lg:px-6 lg:pb-7">
        <h2 className="text-center font-jua text-[26px] font-normal text-[#1f5a80]">{firstName}님의 {monthName} 스티커판</h2>
        <p className="mt-1 text-center text-[13px] text-[#6b93ad]">{classSummary}</p>

        {/* 그날 칸(강의 · 숙제)을 맨 위로 (2026-12-15 Vella: 스크롤 줄이기). 달력에서 다른 날짜를 누르면 이 칸이 바뀌어요 */}
        {!readOnly && panelDay && (
          <div ref={homeworkBox} className="mt-[14px] rounded-[22px] border-2 border-[#bfe3f7] bg-white px-2 py-4 shadow-[0_2px_0_#d5ecf9] sm:p-4">
            <p className="flex flex-wrap items-baseline justify-between gap-x-2 font-jua text-lg text-[#1f5a80]">
              <span>{dayNos[panelDay] ? `DAY ${dayNos[panelDay]} · ` : ""}{dayLabel(panelDay)}{panelDay === today ? " · 오늘" : ""}</span>
              <span className="shrink-0 whitespace-nowrap font-body text-xs font-normal text-[#7aa3bd]">{earlySet.has(panelDay) ? "등록 전 수업 · 강의만 볼 수 있어요" : attendanceByDay.has(panelDay) ? "출석 완료" : panelDay === today ? "아직 출석 전" : "출석 기록 없음"}</span>
            </p>
            <p className="mb-2 mt-2 font-jua text-sm text-[#5b88a6]">강의</p>
            {dayLectures.length === 0 ? (
              <p className="rounded-[14px] bg-[#f2f9fd] px-3 py-3 text-center text-sm text-[#7aa3bd]">{panelDay === today ? "강의가 올라오면 여기에 보여요." : "이 날 올라온 강의가 없어요."}</p>
            ) : (
              <div className="space-y-1.5">
                {dayLectures.map((l) => (
                  <a key={l.id} href={`/class/${l.id}`} className="flex items-center gap-2 rounded-[14px] bg-[#e9f6fd] px-3 py-2.5 text-[#1f5a80]">
                    <Icon name="replay" size={22} />
                    <span className="min-w-0 flex-1 truncate font-jua text-[15px]">{l.title}</span>
                    <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-[#2b8fc7]">{l.tag}</span>
                  </a>
                ))}
              </div>
            )}
            {panelDay === lastDay && <p className="mt-3 text-center text-xs text-[#7aa3bd]">마지막 수업은 숙제 없이 출석만 해요.</p>}
            {homeworkTargetDay && (
              <div className="mt-4 border-t border-dashed border-[#cfe9f8] pt-3">
                {/* 숙제 글은 접었다 펼 수 있어요 (2026-12-16 Vella) — 다 낸 날은 접힌 채로, 아직이면 펼친 채로. 제출 칸은 늘 보여요 */}
                <details key={homeworkTargetDay} open={!selectedHomework} className="group">
                <summary className="mb-2 flex cursor-pointer list-none items-center justify-between font-jua text-sm text-[#5b88a6] [&::-webkit-details-marker]:hidden">
                  <span>숙제</span>
                  <span className="rounded-full bg-[#f2f9fd] px-2.5 py-0.5 font-body text-xs font-normal text-[#2b8fc7]"><span className="group-open:hidden">숙제 내용 펼치기</span><span className="hidden group-open:inline">접기</span></span>
                </summary>
                {/* 쌤이 올린 숙제 글 (반별 · 속성반은 두 반 모두) → 사진으로 제출 (2026-12-01: 카페 대신 사이트에서) */}
                {dayPosts.length === 0
                  ? <p className="mb-2 rounded-[14px] bg-[#f2f9fd] px-3 py-3 text-center text-sm text-[#7aa3bd]">{hwNotes[homeworkTargetDay] ?? "숙제가 올라오면 여기에 보여요."}</p>
                  : dayPosts.map((post) => (
                    <div key={post.label} className="mb-2 rounded-[14px] bg-[#fffbe6] px-2.5 py-2.5 text-sm leading-relaxed text-[#5a4a16] sm:px-3">
                      {dayPosts.length > 1 && <b className="mb-0.5 block font-jua text-xs text-[#a7741a]">{post.label}</b>}
                      {/* 'RC'/'LC' 줄 = 과목 제목, '1. …' = 항목, 그 아래 줄 = 설명 (lib/homeworkFormat.ts). 단과는 자기 과목만 */}
                      {sectionsForTrack(homeworkSections(post.body), track).map((sec, si) => (
                        <div key={si} className={si > 0 ? "mt-3 border-t border-dashed border-[#f0dc8a] pt-3" : ""}>
                          {sec.subject && <span className={`mb-1.5 inline-block rounded-full px-2.5 py-0.5 font-jua text-xs ${sec.subject === "RC" ? "bg-[#2b8fc7] text-white" : "bg-[#ffd23f] text-[#5a3b00]"}`}>{sec.subject}</span>}
                          {/* 카페 글의 LC 제목 아래 빨간 글씨 — 쌤이 글에 안 써도 매일 붙어요 (2026-12-09 Vella) */}
                          {sec.subject === "LC" && <span className="mb-1.5 ml-1.5 inline-block align-middle text-xs font-bold text-red-500">{LC_NOTE}</span>}
                          <ul className="space-y-2">
                            {sec.items.map((it, ii) => (
                              <li key={ii} className="flex gap-2">
                                {it.no && <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full font-jua text-[11px] ${sec.subject === "LC" ? "bg-[#fff0b8] text-[#8a6a00]" : "bg-[#dff1fb] text-[#1f5a80]"}`}>{it.no}</span>}
                                <span className="min-w-0 break-words">
                                  <b className="text-[#1f3d52]"><IconText text={it.title} /></b>
                                  {it.notes.map((n, ni) => {
                                    const link = linkOf(n);
                                    return link
                                      ? <a key={ni} href={link.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center rounded-full bg-white px-3 py-1 text-[13px] font-bold text-[#2b8fc7] ring-1 ring-[#bfe3f7]">{link.label} ↗</a>
                                      : <span key={ni} className="block text-[13px] text-[#6b6f76]"><IconText text={n} /></span>;
                                  })}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                      {post.ask && post.ask.items.length > 0 && <SolveRequest key={`${post.ask.course}:${post.ask.day}`} appId={appId} course={post.ask.course} day={post.ask.day} items={post.ask.items} sent={post.ask.sent} below={answerBox(answers.filter((y) => y.course === post.ask!.course))} />}
                      {/* 이름 붙은 답안 표 ('[전치사 2 답안]' 줄): 다 푼 뒤에 눌러 채점해요 */}
                      {post.extra && (
                        <details className="mt-2 rounded-xl bg-white/80 ring-1 ring-[#ffe58a]">
                          <summary className="cursor-pointer list-none px-3 py-2.5 text-center font-jua text-sm text-[#1f5a80]">{post.extra.name} 답안 보기 <span className="font-body text-xs font-normal text-[#7aa3bd]">· 다 채운 뒤에 눌러 채점해요</span></summary>
                          <ol className="grid gap-x-3 px-3 pb-3 text-[13px] sm:grid-cols-2">
                            {post.extra.items.map(([word, meaning, no], n) => (
                              <li key={n} className="flex gap-2 border-t border-[#fff0b8] py-1.5">
                                <span className="w-5 shrink-0 text-right font-jua text-[#b8922a]">{no ?? n + 1}</span>
                                <span className="min-w-0 break-words"><b className="text-[#1f3d52]">{word}</b><span className="block text-[#6b6f76]">{meaning}</span></span>
                                {!/[가-힣]/.test(word) && <SayWord word={word} />}
                              </li>
                            ))}
                          </ol>
                        </details>
                      )}
                      {/* 단어 테스트 답안 (자동): 테스트를 본 뒤에 눌러 펼쳐요 */}
                      {post.voca && (
                        <details className="mt-2 rounded-xl bg-white/80 ring-1 ring-[#ffe58a]">
                          <summary className="cursor-pointer list-none px-3 py-2.5 text-center font-jua text-sm text-[#1f5a80]">단어 테스트 답안 보기 <span className="font-body text-xs font-normal text-[#7aa3bd]">· VOCA Test {post.voca.no} · 테스트를 본 뒤에 눌러요</span></summary>
                          <p className="px-3 pb-1 text-center text-[11px] text-[#7aa3bd]">[미국] · [영국]을 누르면 발음을 들을 수 있어요 (소리를 켜 주세요)</p>
                          <ol className="grid gap-x-3 px-3 pb-3 text-[13px] sm:grid-cols-2">
                            {post.voca.items.map(([word, meaning], n) => (
                              <li key={n} className="flex gap-2 border-t border-[#fff0b8] py-1.5">
                                <span className="w-5 shrink-0 text-right font-jua text-[#b8922a]">{n + 1}</span>
                                <span className="min-w-0 break-words"><b className="text-[#1f3d52]">{word}</b><span className="block text-[#6b6f76]">{meaning}</span></span>
                                <SayWord word={word} />
                              </li>
                            ))}
                          </ol>
                        </details>
                      )}
                      {(post.images?.length ?? 0) > 0 && (answerLabel(post.body) ? (
                        <details className="mt-2 rounded-xl bg-white/70 ring-1 ring-[#ffe58a]">
                          <summary className="cursor-pointer list-none px-3 py-2.5 text-center font-jua text-sm text-[#1f5a80]">{answerLabel(post.body)} 보기 <span className="font-body text-xs font-normal text-[#7aa3bd]">· 테스트를 본 뒤에 눌러요</span></summary>
                          <div className="px-1.5 pb-1.5">
                        <div className="mt-2 grid grid-cols-2 gap-1.5">
                          {post.images!.map((url, n) => <a key={url} href={url} target="_blank" rel="noreferrer" className={post.images!.length === 1 ? "col-span-2" : ""}><img src={url} alt={`숙제 안내 사진 ${n + 1}`} className="w-full rounded-xl ring-1 ring-[#ffe58a]" /></a>)}
                        </div>
                          </div>
                        </details>
                      ) : (
                        <div className="mt-2 grid grid-cols-2 gap-1.5">
                          {post.images!.map((url, n) => <a key={url} href={url} target="_blank" rel="noreferrer" className={post.images!.length === 1 ? "col-span-2" : ""}><img src={url} alt={`숙제 안내 사진 ${n + 1}`} className="w-full rounded-xl ring-1 ring-[#ffe58a]" /></a>)}
                        </div>
                      ))}
                    </div>
                  ))}
                </details>
                {answerBox(answers.filter((x) => !answersInPost.has(x.url)))}
                {selectedHomework ? (
                  <div className="rounded-2xl border-2 border-dashed border-[#e0b400] bg-white px-3 py-2.5 text-center text-[#a7741a]">
                    <p className="font-jua text-[15px]">{selectedHomeworkHasSticker ? <>숙제 제출 완료! <Icon name="star" size={18} /></> : "제출 기록 완료 · 기한(다음 날, 주 마지막 수업은 다음 수업일)이 지나 스티커는 없어요."}</p>
                    {selectedHomework.stamp === "good" && <p className="mx-auto mt-1.5 inline-block -rotate-3 rounded-xl border-[3px] border-[#e5707e] px-3 py-1 font-jua text-lg text-[#e5707e]">참 잘했어요</p>}
                    {dayPhotos.length > 0 && (
                      <div className="mt-2 flex justify-center gap-1.5">
                        {dayPhotos.map((ph, n) => (
                          <button key={ph.url} type="button" onClick={() => setOpenPhoto(ph.url)} className="relative">
                            <img src={ph.url} alt={`내가 낸 숙제 사진 ${n + 1}`} className="h-16 w-16 rounded-xl object-cover ring-1 ring-[#ffe58a]" />
                            {ph.pins.length > 0 && <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1 font-jua text-[11px] text-white ring-2 ring-white">{ph.pins.length}</span>}
                          </button>
                        ))}
                      </div>
                    )}
                    {dayPhotos.some((ph) => ph.pins.length > 0) && <p className="mt-1.5 font-jua text-sm text-red-500">쌤 코멘트가 달렸어요 · 사진을 눌러 확인해요</p>}
                    {(dayAudio.length > 0 || (needAudio && !firstLessonSelected && !readOnly)) && <div className="mt-2"><p className="mb-1 text-xs font-bold text-[#a7741a]">녹음 숙제 {dayAudio.length}/{REC_COUNT}</p>{recSlots}</div>}
                    <div className="mt-1 flex flex-wrap items-center justify-center gap-x-1">
                      {!firstLessonSelected && <HomeworkUpload appId={appId} day={homeworkTargetDay} again max={hwMax} />}
                      {cancelForm}
                    </div>
                  </div>
                ) : firstLessonSelected ? (
                  <form action={markHomeworkDone}>
                    <input type="hidden" name="app_id" value={appId} />
                    <input type="hidden" name="day" value={homeworkTargetDay} />
                    <button className="block w-full rounded-2xl bg-[#ffd23f] px-3 py-[13px] text-center font-jua text-lg text-[#5a3b00] shadow-[0_4px_0_#e0b400]"><Icon name="homework" size={24} className="mr-1" />숙제 확인했어요 · 별 받기</button>
                    <p className="mt-1.5 text-center text-xs text-[#a7741a]">개강일은 확인만 해도 별 스티커를 받아요</p>
                  </form>
                ) : needAudio || dayWaiting ? (
                  // 녹음 숙제가 있는 날 (SQL 111): ① 숙제 사진 ② 녹음 — 둘 다 내야 별
                  <div className="space-y-2 rounded-2xl border-2 border-dashed border-[#e0b400] bg-white px-3 py-3 text-[#a7741a]">
                    <p className="text-center font-jua text-[15px]">녹음 숙제가 있는 날이에요 · 사진과 녹음 {REC_COUNT}개를 모두 내면 별을 받아요</p>
                    <div className="rounded-xl bg-[#fffdf3] px-2 py-2.5 ring-1 ring-[#ffe58a]">
                      <p className="mb-1.5 text-center text-sm font-bold">① 숙제 사진 {dayPhotos.length > 0 ? <span className="text-emerald-600">· 냈어요</span> : <span className="text-red-500">· 아직</span>}</p>
                      {dayPhotos.length > 0 && (
                        <div className="mb-1.5 flex justify-center gap-1.5">
                          {dayPhotos.map((ph, n) => <button key={ph.url} type="button" onClick={() => setOpenPhoto(ph.url)}><img src={ph.url} alt={`내가 낸 숙제 사진 ${n + 1}`} className="h-14 w-14 rounded-xl object-cover ring-1 ring-[#ffe58a]" /></button>)}
                        </div>
                      )}
                      <div className="flex justify-center"><HomeworkUpload appId={appId} day={homeworkTargetDay} again={dayPhotos.length > 0} max={hwMax} /></div>
                    </div>
                    <div className="rounded-xl bg-[#fffdf3] px-2 py-2.5 ring-1 ring-[#ffe58a]">
                      <p className="mb-1.5 text-center text-sm font-bold">② 녹음 숙제 {audioDone ? <span className="text-emerald-600">· 다 냈어요</span> : <span className="text-red-500">· {dayAudio.length}/{REC_COUNT}</span>}</p>
                      {recSlots}
                    </div>
                    {dayWaiting && <div className="flex justify-center">{cancelForm}</div>}
                  </div>
                ) : (
                  <HomeworkUpload appId={appId} day={homeworkTargetDay} max={hwMax} />
                )}
              </div>
            )}
          </div>
        )}

        {complete ? (
          <div className="sticker-complete mt-[14px] rounded-[22px] px-4 py-4 text-center">
            <b className="flex items-center justify-center gap-1.5 font-jua text-2xl font-normal"><Icon name="sparkle" size={28} />{monthName} 스티커판 완성!</b>
            <span className="mt-1 block text-[13.5px]">{total}회 강의 + 숙제 {homeworkTotal}개 완주<br />{firstName}님 정말 대단해요 <Icon name="sparkle" size={18} /></span>
          </div>
        ) : null}

        {/* 진행 막대 · 배지는 한 줄로 접어 둬요 (2026-12-15 Vella). 새 배지가 생겼거나 보기 전용(쌤 화면)이면 펼친 채로 */}
        <details className="group mt-[14px] rounded-[22px] bg-white shadow-[0_2px_0_#d5ecf9]" open={readOnly || newBadges.length > 0}>
          <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm text-[#1f5a80] [&::-webkit-details-marker]:hidden">
            <span className="inline-flex items-center gap-1"><Icon name="cloud" size={20} />출석 <b className="font-jua text-base font-normal">{attendanceCount}</b>/{total}</span>
            <span className="inline-flex items-center gap-1"><Icon name="star" size={20} />숙제 <b className="font-jua text-base font-normal">{homeworkCount}</b>/{homeworkTotal}</span>
            {newBadges.length > 0 && <span className="rounded-full bg-[#ff6b8a] px-1.5 py-0.5 font-jua text-[10px] text-white">NEW</span>}
            <span className="ml-auto shrink-0 text-xs font-bold text-[#2b8fc7] group-open:hidden">진행 · 배지 보기</span>
            <span className="ml-auto hidden shrink-0 text-xs font-bold text-[#7aa3bd] group-open:inline">접기</span>
          </summary>
        {complete ? null : (
          <div className="px-4 pb-2 max-sm:px-2.5">
            <div className="mb-1.5 flex items-baseline justify-between text-sm">
              <span className="inline-flex items-center gap-1"><Icon name="cloud" size={20} />출석</span>
              <span><b className="font-jua text-lg font-normal">{attendanceCount}</b> / {total}</span>
            </div>
            <Progress value={attendanceCount} total={total} color="#79c6ef" />
            <div className="mb-1.5 mt-3 flex items-baseline justify-between text-sm">
              <span className="inline-flex items-center gap-1"><Icon name="star" size={20} />숙제</span>
              <span><b className="font-jua text-lg font-normal">{homeworkCount}</b> / {homeworkTotal}</span>
            </div>
            <Progress value={homeworkCount} total={homeworkTotal} color="#ffd23f" />
            {status.lastOnly && <p className="mt-2 text-center font-jua text-[15px] text-[#e5707e]"><Icon name="target" size={20} className="mr-1" />마지막 수업 출석만 하면 스티커판 완성!</p>}
            <p className="mt-3 rounded-[14px] bg-[#fff7d6] px-2 py-[9px] text-center font-jua text-base text-[#a7741a]">강의 완주까지 {Math.max(0, total - attendanceCount)}번 남았어요! 조금만 더 <Icon name="target" size={20} /></p>
          </div>
        )}


        <div className="p-4 pt-2 max-sm:px-2.5">
          <div className="grid grid-cols-5 gap-1 text-center">
            {badgeStates.map((badge) => (
              <div key={badge.id}>
                <div className={`relative mx-auto mb-1 grid h-[52px] w-[52px] place-items-center rounded-full border-[3px] border-white shadow-[0_2px_6px_rgba(31,90,128,.2)] ${badge.earned ? "" : "opacity-55 grayscale"}`} style={{ background: badge.earned ? badge.color : "#eef2f5" }}>
                  <BadgeIcon type={badge.icon} />
                  {newBadges.includes(badge.id) && <span className="absolute -mt-[54px] ml-[38px] rounded-full bg-[#ff6b8a] px-1.5 py-0.5 font-jua text-[10px] text-white">NEW</span>}
                </div>
                <p className="m-0 font-jua text-xs leading-[1.3] text-[#1f5a80]">{badge.title}<br /><small className="font-body text-[11px] text-[#7aa3bd]">{badge.count}</small></p>
              </div>
            ))}
          </div>
        </div>
        </details>

        <div className="mt-[14px] rounded-[22px] bg-white p-4 shadow-[0_2px_0_#d5ecf9] max-sm:px-2.5">
          <div className="mb-1.5 grid grid-cols-5 gap-[5px] text-center font-jua text-[13px] text-[#7aa3bd]">
            {["월", "화", "수", "목", "금"].map((day) => <span key={day}>{day}</span>)}
          </div>
          <div className="grid grid-cols-5 gap-[5px]">
            {weeks.flatMap((week, weekIndex) => week.map((day, dayIndex) => {
              if (!day) return <div key={`blank-${weekIndex}-${dayIndex}`} className="invisible min-h-[74px] lg:min-h-[100px]" />;
              const isLesson = lessonDays.has(day);
              const holiday = holidays[day];
              const isToday = day === today;
              const att = attendanceByDay.get(day);
              const didHomework = homeworkDays.has(day);
              const future = isLesson && day > today;
              const missed = isLesson && day <= today && !att;
              const rotation = ((Number(day.slice(-2)) * 7) % 25) - 12;
              const cloudNew = newStickers.includes(`${day}:attendance`);
              const starNew = newStickers.includes(`${day}:homework`);
              const early = earlySet.has(day) && !holiday;
              const pickable = !readOnly && (isLesson || early) && day <= today;
              const picked = pickable && day === panelDay;
              return (
                <div
                  key={day}
                  role={pickable ? "button" : undefined}
                  tabIndex={pickable ? 0 : undefined}
                  aria-label={pickable ? `${Number(day.slice(5, 7))}월 ${Number(day.slice(-2))}일 강의·숙제 보기` : undefined}
                  onClick={pickable ? () => pickHomeworkDay(day) : undefined}
                  onKeyDown={pickable ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pickHomeworkDay(day); } } : undefined}
                  className={`relative min-h-[74px] lg:min-h-[100px]${pickable ? " cursor-pointer" : ""}${picked ? " ring-2 ring-[#ffd23f] ring-offset-1" : ""} min-w-0 rounded-[14px] px-px pb-1 pt-1 ${holiday ? "border-2 border-transparent bg-transparent" : early ? "border-2 border-dashed border-[#cfe6f5] bg-white/60" : !isLesson ? "border-2 border-transparent bg-transparent" : future || missed ? "border-2 border-dashed border-[#c4e2f4] bg-white" : isToday ? "border-2 border-[#2b8fc7] bg-[#eaf6fd]" : "border-2 border-[#e1f1fb] bg-[#f7fcff]"}`}>
                  {isToday && <span className="absolute -right-1 -top-2 rounded-full bg-[#2b8fc7] px-1.5 py-0.5 font-jua text-[10px] text-white">오늘</span>}
                  <div className={`pl-1 text-left font-jua text-sm lg:pl-2 lg:text-lg ${holiday ? "text-[#e5707e]" : isToday ? "text-[#2b8fc7]" : isLesson ? "text-[#5b88a6]" : "text-[#c6dceb]"}`}>{dayNumberLabel(day, cohort)}</div>
                  {holiday && <div className="mt-2 truncate font-jua text-[10px] text-[#e5707e]">{holiday}</div>}
                  {early && <div className="mt-1 text-center font-jua text-[10px] leading-tight text-[#7aa3bd] lg:mt-4 lg:text-xs">강의<br />보기</div>}
                  {isLesson && <div className="mt-[3px] flex h-[30px] justify-center lg:mt-4 lg:origin-top lg:scale-[1.45]">
                    <div className="grid w-7 place-items-center">
                      {att ? <span className={cloudNew ? "mock-pop" : ""} style={{ display: "inline-block", transform: `rotate(${rotation}deg)`, ["--r" as string]: `${rotation}deg` } as React.CSSProperties}><CloudSticker fill="#79c6ef" size={27} /></span> : <EmptySlot />}
                    </div>
                    <div className="grid w-7 place-items-center">
                      {day === lastDay ? <span className="text-center font-jua text-[9px] leading-tight text-[#79a9c6]">출석<br />만</span> : didHomework ?<span className={starNew ? "mock-pop" : ""} style={{ display: "inline-block", transform: `rotate(${-rotation}deg)`, ["--r" as string]: `${-rotation}deg` } as React.CSSProperties}><StarSticker size={23} /></span> : future ? <EmptySlot /> : missed ? <EmptySlot /> : null}
                    </div>
                  </div>}
                </div>
              );
            }))}
          </div>
          <div className="mt-3 flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs text-[#5b88a6]">
            <span className="flex items-center gap-[3px]"><CloudSticker fill="#79c6ef" size={22} />출석</span>
            <span className="flex items-center gap-[3px]"><StarSticker size={18} />숙제</span>
            {!readOnly && <span className="w-full text-center font-bold text-[#2b8fc7]">수업 날짜를 누르면 그날 강의와 숙제가 나와요</span>}
          </div>
        </div>

        <button type="button" onClick={downloadBoard} className="mt-[14px] block w-full rounded-[18px] bg-[#2b8fc7] px-3 py-3.5 font-jua text-lg text-white shadow-[0_4px_0_#1f6f9d]"><Icon name="camera" size={24} className="mr-1.5" />스티커판 이미지로 저장</button>
      </main>
      {(() => {
        const ph = openPhoto ? Object.values(photos).flat().find((x) => x.url === openPhoto) : null;
        if (!ph) return null;
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3" role="dialog" aria-modal="true" aria-label="내 숙제 사진" onClick={() => setOpenPhoto(null)}>
            <div className="max-h-[calc(92vh/var(--z,1))] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-3" onClick={(e) => e.stopPropagation()}>
              <div className="relative overflow-hidden rounded-2xl">
                <img src={ph.url} alt="내가 낸 숙제 사진" className="block w-full" />
                {ph.pins.map((p, n) => <span key={n} className="absolute grid h-7 w-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-red-500 font-jua text-sm text-white shadow ring-2 ring-white" style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}>{n + 1}</span>)}
              </div>
              {ph.pins.length > 0 && (
                <ol className="mt-3 space-y-2 px-1">
                  <li className="font-jua text-base text-[#1f5a80]">쌤 코멘트</li>
                  {ph.pins.map((p, n) => (
                    <li key={n} className="flex items-start gap-2 text-[15px] text-slate-700">
                      <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-red-500 font-jua text-xs text-white">{n + 1}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block whitespace-pre-line break-words">{p.body}</span>
                        {p.id && !readOnly && <ReplyBox id={p.id} initial={p.reply ?? ""} />}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
              <button type="button" onClick={() => setOpenPhoto(null)} className="mt-3 block w-full rounded-2xl bg-[#2b8fc7] py-3 font-jua text-lg text-white">닫기</button>
            </div>
          </div>
        );
      })()}
    </section>
  );
}

// 쌤 코멘트에 답글 (코멘트 하나에 한 번, 고쳐 쓸 수 있어요)
function ReplyBox({ id, initial }: { id: string; initial: string }) {
  const [text, setText] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  if (!open) {
    return (
      <span className="mt-1 block text-sm">
        {saved && <span className="block rounded-lg bg-[#eaf6fd] px-2.5 py-1.5 text-[#1f5a80]">내 답글: {saved}</span>}
        <button type="button" onClick={() => setOpen(true)} className="mt-0.5 text-xs font-bold text-[#2b8fc7] underline underline-offset-2">{saved ? "답글 고치기" : "답글 달기"}</button>
      </span>
    );
  }
  return (
    <span className="mt-1 block space-y-1.5">
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} maxLength={300} placeholder="쌤에게 답글을 남겨요" className="w-full rounded-xl border border-[#cfe9f8] px-3 py-2 text-sm" />
      {msg && <span className="block text-xs font-bold text-red-600">{msg}</span>}
      <span className="flex gap-2">
        <button type="button" onClick={() => { setOpen(false); setText(saved); setMsg(""); }} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">취소</button>
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            const res = await replyToPhotoComment(id, text);
            setBusy(false);
            if (res.error) return setMsg(res.error);
            setSaved(text.trim()); setOpen(false); setMsg("");
          }}
          className="rounded-full bg-[#2b8fc7] px-3 py-1 text-xs font-bold text-white disabled:opacity-60"
        >{busy ? "보내는 중…" : "답글 보내기"}</button>
      </span>
    </span>
  );
}

function Progress({ value, total, color }: { value: number; total: number; color: string }) {
  return <div className="mb-3 h-3 overflow-hidden rounded-full bg-[#e6f4fc]"><i className="block h-full rounded-full transition-all" style={{ width: `${total ? Math.min(100, value / total * 100) : 0}%`, background: color }} /></div>;
}

function BadgeIcon({ type }: { type: "welcome" | "cloud" | "star" | "medal" | "rainbow" }) {
  if (type === "welcome") return <Icon name="wave" size={28} />;
  if (type === "cloud") return <CloudSticker fill="#79c6ef" size={34} face={false} />;
  if (type === "star") return <StarSticker size={32} face={false} />;
  return <Icon name={type === "medal" ? "trophy" : "sparkle"} size={28} />;
}

function CloudSticker({ fill, size, face = true }: { fill: string; size: number; face?: boolean }) {
  return (
    <svg width={size} height={size * 0.78} viewBox="0 0 64 50" aria-hidden="true" className="shrink-0">
      <g fill="white" stroke="white" strokeWidth="7" strokeLinejoin="round"><CloudParts /></g>
      <g fill={fill}><CloudParts /></g>
      {face && <g fill="#24445c">
        <circle cx="26" cy="31" r="2" /><circle cx="38" cy="31" r="2" />
        <path d="M29 35q3 3 6 0" stroke="#24445c" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <ellipse cx="21" cy="35" rx="3" ry="1.8" fill="#ff9fb4" opacity=".8" /><ellipse cx="43" cy="35" rx="3" ry="1.8" fill="#ff9fb4" opacity=".8" />
      </g>}
    </svg>
  );
}

function CloudParts() {
  return <><circle cx="18" cy="30" r="10" /><circle cx="31" cy="22" r="13" /><circle cx="45" cy="29" r="10" /><rect x="9" y="27" width="46" height="14" rx="7" /></>;
}

function StarSticker({ size, face = true }: { size: number; face?: boolean }) {
  const points = Array.from({ length: 10 }, (_, index) => {
    const angle = -Math.PI / 2 + index * Math.PI / 5;
    const radius = index % 2 ? 10.5 : 22;
    return `${(25 + radius * Math.cos(angle)).toFixed(1)},${(27 + radius * Math.sin(angle)).toFixed(1)}`;
  }).join(" ");
  return (
    <svg width={size} height={size} viewBox="0 0 50 50" aria-hidden="true" className="shrink-0">
      <polygon points={points} fill="white" stroke="white" strokeWidth="7" strokeLinejoin="round" />
      <polygon points={points} fill="#ffd23f" stroke="#f5b800" strokeWidth="1.2" strokeLinejoin="round" />
      {face && <g fill="#5a3b00"><circle cx="21" cy="27" r="1.8" /><circle cx="29" cy="27" r="1.8" /><path d="M22.5 31q2.5 2.5 5 0" stroke="#5a3b00" strokeWidth="1.6" fill="none" strokeLinecap="round" /></g>}
    </svg>
  );
}

function EmptySlot() {
  return <span className="h-[18px] w-[18px] rounded-full border-2 border-dashed border-[#cfe6f4]" />;
}

function Confetti() {
  const colors = ["#ff8fab", "#ffd23f", "#79c6ef", "#b9a7ff", "#8fe3b0"];
  return <div className="mock-confetti" aria-hidden="true">{Array.from({ length: 40 }, (_, index) => <i key={index} style={{ left: `${(index * 47 + 9) % 100}%`, background: colors[index % colors.length], animationDelay: `${-(index * 13 % 32) / 10}s`, animationDuration: `${2.6 + (index * 7 % 16) / 10}s` }} />)}</div>;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number, fill: string, stroke = "transparent", lineWidth = 0, dash: number[] = []) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke !== "transparent") {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.setLineDash(dash);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawStoryCloud(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, fill: string, face = false) {
  const scale = size / 64;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = "white";
  ctx.beginPath();
  ctx.arc(18, 30, 10, 0, Math.PI * 2);
  ctx.arc(31, 22, 13, 0, Math.PI * 2);
  ctx.arc(45, 29, 10, 0, Math.PI * 2);
  ctx.roundRect(9, 27, 46, 14, 7);
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(18, 30, 10, 0, Math.PI * 2);
  ctx.arc(31, 22, 13, 0, Math.PI * 2);
  ctx.arc(45, 29, 10, 0, Math.PI * 2);
  ctx.roundRect(9, 27, 46, 14, 7);
  ctx.fill();
  if (face) {
    ctx.fillStyle = "#24445c";
    ctx.beginPath();
    ctx.arc(26, 31, 1.8, 0, Math.PI * 2);
    ctx.arc(38, 31, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawStoryStar(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 50, size / 50);
  ctx.beginPath();
  for (let index = 0; index < 10; index++) {
    const angle = -Math.PI / 2 + index * Math.PI / 5;
    const radius = index % 2 ? 10.5 : 22;
    const px = 25 + radius * Math.cos(angle);
    const py = 27 + radius * Math.sin(angle);
    if (index === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = "white";
  ctx.strokeStyle = "white";
  ctx.lineWidth = 7;
  ctx.lineJoin = "round";
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#ffd23f";
  ctx.strokeStyle = "#f5b800";
  ctx.lineWidth = 1.2;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawStoryCircle(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.strokeStyle = "#cfe6f4";
  ctx.lineWidth = 4;
  ctx.setLineDash([5, 5]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}
