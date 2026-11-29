import Icon from "@/components/Icon";
import Link from "next/link";
import { todayKST } from "@/lib/config";
import { addAttendance, listAttendance } from "@/lib/db";
import { activeStudentApps } from "@/lib/student";
import { classDaysOf, holidaysOf } from "@/lib/classCalendar";
import { isClassDay, nextClassDay } from "@/lib/attendanceDays";
import { specialDay } from "@/lib/special";
import { canWatch } from "@/lib/access";
import LoginCard from "../class/LoginCard";
import { classAppsFor } from "@/lib/classCohort";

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

// 출석 QR은 하나예요. 반·시간 구분 없이, 찍으면 오늘 출석으로 남아요.
// (예전에 인쇄한 반별 QR의 ?k=… 주소로 들어와도 똑같이 출석돼요.)
export default async function Check() {
  const { loggedIn, apps } = await activeStudentApps();
  if (loggedIn && apps.length === 0) {
    return <LoginCard next="/check" note="로그인 후 이용해 주세요. 출석은 로그인한 수강생만 할 수 있어요." />; // 예전 로그인 기록만 남아 있을 때도 다시 로그인하게
  }
  if (apps.length === 0) {
    return <LoginCard next="/check" note="출석하려면 먼저 로그인해 주세요. (처음 한 번만)" />;
  }

  // 수업 기수(날짜 기준)의 신청으로 출석해요. 모집 기수와 상관없어요.
  const { apps: thisMonth } = await classAppsFor(apps);
  const mine = thisMonth.filter(canWatch);
  if (mine.length === 0) {
    return (
      <Box title="출석할 수 없어요">
        <p className="text-slate-600">
          {thisMonth.length > 0 ? "교재비 납부 확인 후 출석 스티커를 받을 수 있어요." : "이번 달 수강 신청 내역이 없어요."}
        </p>
      </Box>
    );
  }

  // 수업이 있는 날만 출석이 돼요: 학생 반의 수업일이면서 공휴일이 아닌 날 (같은 반 오전↔저녁 교차 수강은 그대로 인정)
  const today = todayKST();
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

  return (
    <Box title={already ? "오늘은 이미 출석했어요" : "출석 완료!"} icon={already ? "cloud" : "check"}>
      <p className="text-slate-600">{already ? "출석은 하루에 한 번만 찍으면 돼요." : `${mine[0].name}님, 오늘도 왔네요 :)`}</p>
      <p className="font-jua text-5xl text-sky-deep">{days.size}</p>
      <p className="text-sm text-slate-500">이번 달 모은 출석 스티커</p>
    </Box>
  );
}
