import Link from "next/link";
import Icon from "@/components/Icon";
import StudentLogin from "@/app/class/StudentLogin";
import { isViewOnly } from "@/lib/auth";
import { activeStudentApps } from "@/lib/student";
import { currentClassApp } from "@/lib/dashboard";
import { listHomeworkPosts, listVocaKeys } from "@/lib/db";
import { answerSetName, answerSetCourse } from "@/lib/homeworkFormat";
import { classDaysOf } from "@/lib/classCalendar";
import { todayKST } from "@/lib/config";
import { safe } from "@/lib/safe";
import { openDays, vocaEligible, SET_NO } from "@/lib/vocaGame";
import VocaGame from "./VocaGame";

export const dynamic = "force-dynamic";
export const metadata = { title: "단어 게임 · vella_toeic", robots: { index: false } };

// 단어 게임 (2026-12-09 Vella): 시작반 단어일기(voca_answers Test 1~18)를 게임하듯 외워요.
// 납부 완료 수강생(시작반 · 문풀반 · 속성반). 단어일기 DAY n은 n번째 수업 날부터 열려요. 단어는 쌤 자료라 로그인한 대상 학생에게만 보내요.
export default async function VocaPage() {
  const { loggedIn, apps } = await activeStudentApps();
  if (!loggedIn) return <StudentLogin next="/class/voca" note="강의실과 같은 이름·비밀번호로 들어와요." socialNote="강의실과 같은 구글·카카오 계정으로 들어와요." />;
  const today = todayKST();
  const app = await safe("voca.app", () => currentClassApp(apps, today), null);
  const shell = (body: React.ReactNode) => (
    <div className="mx-auto max-w-md space-y-3 pt-8">
      <h1 className="flex items-center justify-center gap-2 font-jua text-[26px] text-sky-ink"><Icon name="reading" size={36} />단어 게임</h1>
      {body}
      <p className="text-center"><Link href="/class" className="text-sm text-sky-deep underline underline-offset-2">강의실로</Link></p>
    </div>
  );
  if (!app || !vocaEligible(app)) return shell(<p className="card text-center text-slate-600">단어 게임은 이번 달 수강생이 단어를 외우는 곳이에요.</p>);

  // 단어일기 DAY n = 그 반 n번째 수업 날 숙제 (주 4일 수업일 순서)
  const allDays = await safe("voca.days", () => classDaysOf({ cohort: app.cohort, course: app.course, track: "all" }), [] as string[]);
  const done = allDays.filter((d) => d <= today).length;
  const open = openDays(done);
  if (open === 0) return shell(<p className="card text-center text-slate-600">개강일부터 단어일기 DAY 1이 열려요.</p>);

  const keys = await safe("voca.keys", () => listVocaKeys("start", Array.from({ length: open }, (_, i) => i + 1)), []);
  const days: { no: number; name?: string; items: [string, string][] }[] = keys.map((k) => ({ no: k.test_no, items: (k.items ?? []).map(([w, m]) => [w, m] as [string, string]) })).filter((d) => d.items?.length).sort((a, b) => a.no - b.no);
  // 특별 게임 (2026-12-22 Vella: 전치사 · 접속부사 답안 표도 게임으로 따로): 시작반 숙제 글에 '[이름 답안]' 줄로 나간 표만, 그 숙제가 나간 날부터 열려요.
  const posts = await safe("voca.posts", () => listHomeworkPosts(app.cohort), []);
  const setNames = [...new Set(posts.filter((x) => x.course === "start" && x.day <= today).sort((a, b) => a.day.localeCompare(b.day)).map((x) => answerSetName(x.body)).filter((n): n is string => n != null))];
  const sets = await safe("voca.sets", () => Promise.all(setNames.map(async (name, i) => ({ no: SET_NO + i + 1, name, items: ((await listVocaKeys(answerSetCourse(name), [0]))[0]?.items ?? []).map(([w, m]) => [w, m] as [string, string]) }))), []);
  days.push(...sets.filter((x) => x.items.length >= 4));
  if (days.length === 0) return shell(<p className="card text-center text-slate-600">단어가 아직 준비되지 않았어요. 잠시 후 다시 들어와 주세요.</p>);

  return shell(
    <>
      <p className="text-center text-sm text-[#6b93ad]">단어일기 단어를 10개씩 풀어요. 틀린 단어는 다시 나와요!<br />한 번도 안 틀리면 별 3개를 받아요.</p>
      <VocaGame cohort={app.cohort} days={days} today={open} readOnly={await isViewOnly()} />
    </>,
  );
}
