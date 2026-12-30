import Icon from "@/components/Icon";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BOOKS, COURSES, TIME_SLOTS, TRACKS, isDeskPickup, todayKST } from "@/lib/config";
import { confirmBookReceived } from "@/app/actions";
import { getAccountId, isViewOnly } from "@/lib/auth";
import { safe } from "@/lib/safe";
import { addAttendance, listAttendance } from "@/lib/db";
import { activeStudentApps } from "@/lib/student";
import { classDaysOf, holidaysOf } from "@/lib/classCalendar";
import { isClassDay, nextClassDay } from "@/lib/attendanceDays";
import { specialDay } from "@/lib/special";
import { canWatch } from "@/lib/access";
import LoginCard from "../class/LoginCard";
import { classCohortNow } from "@/lib/classCohort";

export const dynamic = "force-dynamic";
export const metadata = { title: "출석 체크 · vella_toeic", robots: { index: false } };

function Box({ title, children, icon = "cloud" }: { title: string; children: React.ReactNode; icon?: string }) {
  return (
    <div className="pt-12">
      <div className="card mx-auto max-w-sm space-y-3 text-center">
        <Icon name={icon} size={64} className="mx-auto block" />
        <p className="font-jua text-3xl text-sky-ink">{title}</p>
        {children}
        <Link href="/class" className="btn-ghost mt-2">강의실로 가기</Link>
      </div>
    </div>
  );
}

// 출석 QR은 하나예요. 반·시간 구분 없이, 찍으면 오늘 출석으로 남아요. (예전에 인쇄한 반별 QR의 ?k=… 주소도 똑같아요)
// 첫 수업 날도 같은 QR (2026-12-30 Vella):
//   신청 없음(취소 포함 · 지난달 신청만) → 교재 신청 / 입금 전 → 납부 화면(출석 안 됨, 입금이 확인되면 자동으로 여기로 돌아와 출석)
//   납부 완료 → 출석 + 교재를 아직 안 받은 현장 학생에게 '교재 수령 준비 완료' [받았어요]
export default async function Check({ searchParams }: { searchParams: Promise<{ book?: string; got?: string }> }) {
  const { book, got } = await searchParams;
  const { loggedIn, apps } = await activeStudentApps();
  const today = todayKST();
  const now = await safe("check.cohort", () => classCohortNow(today), today.slice(0, 7));
  const month = Number(now.slice(5, 7));
  const needApply = (kind: string) => (
    <Box title={`${month}월 신청이 아직 없어요`} icon="book">
      <p className="text-slate-600">교재 신청과 입금을 마치면<br />출석하고 교재를 받을 수 있어요.</p>
      <Link href={`/guide/${kind}`} className="btn w-full">{month}월 교재 신청하기</Link>
    </Box>
  );
  if (apps.length === 0) {
    if (await getAccountId()) return needApply("onsite"); // 로그인은 했는데 신청이 없거나 취소됐어요
    return <LoginCard next="/check" note={loggedIn ? "로그인 후 이용해 주세요. 출석은 로그인한 수강생만 할 수 있어요." : "출석하려면 먼저 로그인해 주세요. (처음 한 번만)"} />;
  }

  // 수업 기수(날짜 기준)의 신청으로 출석해요. 모집 기수와 상관없어요.
  const thisMonth = apps.filter((a) => a.cohort === now);
  if (thisMonth.length === 0) return needApply([...apps].sort((a, b) => b.cohort.localeCompare(a.cohort))[0].kind);
  const mine = thisMonth.filter(canWatch);
  // 입금 전에는 출석이 절대 안 돼요 → 계좌·금액 화면으로 바로 넘겨요
  if (mine.length === 0) redirect(`/my/${thisMonth[0].id}?qr=1`);

  // 수업이 있는 날만 출석이 돼요: 학생 반의 수업일이면서 공휴일이 아닌 날 (같은 반 오전↔저녁 교차 수강은 그대로 인정)
  const calendars = await Promise.all(mine.map(async (a) => ({ a, days: await classDaysOf(a), holidays: await holidaysOf(a.cohort) })));
  const classToday = calendars.filter((c) => isClassDay(c.days, c.holidays, today)).map((c) => c.a);
  if (classToday.length === 0) {
    const next = calendars.map((c) => nextClassDay(c.days, c.holidays, today)).filter((d): d is string => !!d).sort()[0];
    return (
      <Box title="오늘은 수업이 없는 날이에요">
        <p className="text-slate-600">{next ? <>다음 수업: <b>{specialDay(next)}</b></> : "이번 달 수업이 모두 끝났어요."}</p>
      </Box>
    );
  }

  if (await isViewOnly()) return <Box title="학생 화면 보기 중이에요"><p className="text-slate-600">보기 전용이라 출석은 기록하지 않아요.</p></Box>;

  let days: Set<string>;
  let already = false;
  try {
    // 출석은 하루 한 번이면 돼요. 이미 찍었으면 그대로 두고 안내만 해요.
    // 이번 달 출석 기록만 한 번 읽어요 (숙제 기록은 읽지 않아요)
    const from = [`${today.slice(0, 7)}-01`, ...calendars.filter((c) => classToday.includes(c.a)).map((c) => c.days[0]).filter(Boolean)].sort()[0];
    const attendance = await listAttendance(classToday.map((a) => a.id), from);
    already = attendance.some((x) => x.day === today);
    if (!already) await Promise.all(classToday.map((a) => addAttendance(a.id, today)));
    days = new Set([...attendance.map((a) => a.day), today]);
  } catch (e) {
    // 원인을 바로 알 수 있게 오류 내용을 작게 보여줘요. (학생이 캡처해서 Vella에게 보내면 돼요)
    const detail = e instanceof Error ? e.message : typeof e === "object" && e ? JSON.stringify(e) : String(e);
    console.error("출석 저장 실패", detail);
    return (
      <Box title="출석 저장 중 문제가 생겼어요">
        <p className="text-slate-600">잠시 후 QR을 다시 찍어 주세요.<br />계속 안 되면 이 화면을 캡처해서 Vella쌤에게 보내 주세요.</p>
        <p className="break-all rounded-xl bg-slate-50 p-2 text-left text-xs text-slate-400">{detail}</p>
      </Box>
    );
  }

  // 교재를 아직 안 받은 현장 학생 (데스크에서 미리 받는 학생 · 불라방은 출석만)
  const wait = classToday.find((a) => a.kind === "onsite" && a.status === "paid" && !isDeskPickup(a));
  if (wait) {
    const received = (label: string) => (
      <form action={confirmBookReceived}><input type="hidden" name="id" value={wait.id} /><button className="btn w-full !py-4 !text-xl">{label}</button></form>
    );
    // 지난번에 [받았어요]를 안 누른 학생에게는 먼저 물어봐요
    if (days.size > 1 && book !== "1") {
      return (
        <Box title="교재 받으셨나요?" icon="book">
          <p className="font-bold text-emerald-700">오늘 출석은 완료됐어요</p>
          {received("네, 받았어요")}
          <Link href="/check?book=1" className="block text-sm text-slate-500 underline underline-offset-2">아직 못 받았어요</Link>
        </Box>
      );
    }
    return (
      <div className="pt-6">
        <div className="mx-auto max-w-sm space-y-4 rounded-[28px] bg-emerald-600 p-6 text-center text-white shadow-[0_10px_30px_rgba(5,150,105,0.35)]">
          <p className="text-sm font-bold opacity-90">출석 완료</p>
          <p className="font-jua text-3xl leading-tight">교재 수령 준비 완료!</p>
          <div className="space-y-2 rounded-2xl bg-white p-4 text-slate-800">
            <p className="font-jua text-3xl text-sky-ink">{wait.name}</p>
            <p className="font-bold text-slate-600">{COURSES[wait.course].label} {TRACKS[wait.track]}{wait.slot ? ` · ${TIME_SLOTS[wait.slot]}` : ""}</p>
            <ul className="space-y-1.5 border-t border-slate-100 pt-2">
              {wait.books.map((b) => <li key={b} className="rounded-xl bg-sky-soft py-2 font-jua text-xl text-sky-ink">{BOOKS[b]}</li>)}
            </ul>
            <p className="font-bold text-emerald-700">교재 {wait.books.length}권</p>
          </div>
          <p className="text-sm">이 화면을 보여 주고 교재를 받아 주세요.<br />받은 뒤에 아래 버튼을 눌러 주세요.</p>
          {received("교재 받았어요")}
        </div>
      </div>
    );
  }

  return (
    <Box title={got ? "출석 · 교재 모두 완료!" : already ? "오늘은 이미 출석했어요" : "출석 완료!"} icon={already && !got ? "cloud" : "check"}>
      <p className="text-slate-600">{already && !got ? "출석은 하루에 한 번만 찍으면 돼요." : `${mine[0].name}님, 오늘도 왔네요 :)`}</p>
      <p className="font-jua text-5xl text-sky-deep">{days.size}</p>
      <p className="text-sm text-slate-500">이번 달 모은 출석 스티커</p>
    </Box>
  );
}
