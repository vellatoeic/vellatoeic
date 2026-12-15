import Link from "next/link";
import Icon from "@/components/Icon";
import StudentLogin from "@/app/class/StudentLogin";
import AudioList from "@/components/audio/AudioList";
import { activeStudentApps } from "@/lib/student";
import { canWatch } from "@/lib/access";
import { audioBooksFor, dayDiff, studentAudioWindow } from "@/lib/audio";
import { listAudios } from "@/lib/db";
import { BOOKS, COURSES, TRACKS, todayKST } from "@/lib/config";
import { cohortOpenAt } from "@/lib/viewWindowServer";
import { isOpened, openLabel } from "@/lib/viewWindow";
import { safe } from "@/lib/safe";

export const dynamic = "force-dynamic";
export const metadata = { title: "자료실 · vella_toeic", robots: { index: false } };

// 자료실 (2026-12-15 Vella: 'LC 음원 어디 있냐'는 질문이 많아서 메뉴에 자료실을 만들고 음원을 여기로 옮겨요).
// 규칙은 강의실에 있던 그대로: 납부 완료 · 같은 기수 · 신청 교재에 그 LC 교재가 있을 때만, 본인 반 첫 수업일(또는 납부일)부터 종강일까지, 개강일은 오전 9시부터.
export default async function FilesPage() {
  const { loggedIn, apps } = await activeStudentApps();
  if (!loggedIn) return <StudentLogin next="/class/files" note="강의실과 같은 이름·비밀번호로 들어와요." socialNote="강의실과 같은 구글·카카오 계정으로 들어와요." />;
  const today = todayKST();
  const paid = apps.filter(canWatch).sort((a, b) => b.cohort.localeCompare(a.cohort));
  const boxes = (await safe("files.audio", () => Promise.all(paid.filter((a) => audioBooksFor(a).length > 0).map(async (a) => {
    const period = await studentAudioWindow(a);
    if (!period || today > period.end) return null;
    const openAt = await cohortOpenAt(a.cohort);
    const open = today >= period.start && isOpened(openAt);
    const books = audioBooksFor(a);
    const list = open ? (await listAudios(a.cohort)).filter((x) => books.includes(x.book)) : [];
    return { a, period, open, openAt, books, list };
  })), [])).filter((x) => x !== null);
  const noLc = paid.length > 0 && paid.every((a) => audioBooksFor(a).length === 0);

  return (
    <div className="mx-auto max-w-md space-y-3 pt-8">
      <h1 className="flex items-center justify-center gap-2 font-jua text-[26px] text-sky-ink"><Icon name="headphones" size={36} />자료실</h1>
      <p className="text-center text-sm text-slate-500">LC 음원을 여기서 받아요</p>
      {boxes.length === 0 && (
        <p className="card text-center text-slate-600">
          {paid.length === 0 ? "납부가 확인되면 이곳에서 LC 음원을 받을 수 있어요." : noLc ? "RC 단과는 LC 교재가 없어서 받을 음원이 없어요." : "지금 받을 수 있는 음원이 없어요. 음원은 종강일까지만 받을 수 있어요."}
        </p>
      )}
      {boxes.map(({ a, period, open, openAt, books, list }) => {
        const [, m, d] = period.end.split("-").map(Number);
        const left = dayDiff(today, period.end);
        const [, sm, sd] = period.start.split("-").map(Number);
        return (
          <section key={a.id} className="card space-y-2">
            <p className="text-sm text-slate-500">{Number(a.cohort.slice(5, 7))}월 · {COURSES[a.course].label} {TRACKS[a.track]}</p>
            <p className="flex flex-wrap items-center gap-1.5 font-jua text-lg text-sky-ink"><Icon name="headphones" size={26} />LC 음원 <span className="text-sm text-slate-500">({books.map((b) => BOOKS[b]).join(", ")} 교재{open ? ` · ${list.length}개` : ""})</span></p>
            {!open ? (
              <p className="rounded-2xl bg-sky-soft p-4 text-sm text-slate-600">{today < period.start || !openAt ? `${sm}/${sd}` : openLabel(openAt)}부터 종강일({m}/{d})까지 받을 수 있어요.</p>
            ) : (
              <>
                <p className={`text-sm font-bold ${left <= 3 ? "text-red-500" : "text-sky-deep"}`}>{m}/{d}까지 다운로드 가능 ({left === 0 ? "D-DAY" : `D-${left}`}) · 종강일이 지나면 다시 받을 수 없어요</p>
                {list.length === 0 ? <p className="text-sm text-slate-500">음원이 올라오면 여기에 보여요.</p> : <AudioList cohort={a.cohort} items={list.map((x) => ({ id: x.id, title: x.title }))} />}
                <p className="text-xs text-slate-500">받은 파일 위치 · 아이폰: 파일 앱 → 다운로드 / 갤럭시: 내 파일 → 다운로드</p>
              </>
            )}
          </section>
        );
      })}
      <p className="text-center"><Link href="/class" className="text-sm text-sky-deep underline underline-offset-2">강의실로</Link></p>
    </div>
  );
}
