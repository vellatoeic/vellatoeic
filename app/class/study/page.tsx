import Link from "next/link";
import Icon from "@/components/Icon";
import StudentLogin from "@/app/class/StudentLogin";
import { getStudentIds, isViewOnly } from "@/lib/auth";
import { getApplications, listMyStudyProofs, photoUrls } from "@/lib/db";
import { canWatch } from "@/lib/access";
import { selfStudyDefault, studyEligible } from "@/lib/study";
import { classDaysOf } from "@/lib/classCalendar";
import { classCohortNow } from "@/lib/classCohort";
import { specialDay } from "@/lib/special";
import { todayKST } from "@/lib/config";
import { removeStudyProof } from "@/app/actions";
import StudyForm from "./StudyForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "스터디 인증 · vella_toeic", robots: { index: false } };

// 문풀반 스터디 인증 (SQL 73, 2026-12-04 Vella: 카페 '문풀반 스터디 인증' 게시판 대신)
// 문풀반 RC를 듣는 학생(문풀반 종합·격일·RC 단과 + 속성반) 중 조장이 대표로 스터디 사진 · 함께한 조원 · 막힌 문제 번호를 올려요. 스터디 공지의 [인증하러 가기]가 여기로 와요.
export default async function StudyPage() {
  const ids = await getStudentIds();
  if (ids.length === 0) return <StudentLogin next="/class/study" note="강의실과 같은 이름·비밀번호로 들어와요." socialNote="강의실과 같은 구글·카카오 계정으로 들어와요." />;
  const today = todayKST();
  const cohort = await classCohortNow(today);
  const app = (await getApplications(ids)).filter((a) => canWatch(a) && studyEligible(a)).sort((a, b) => (a.cohort === cohort ? -1 : 0) - (b.cohort === cohort ? -1 : 0) || b.cohort.localeCompare(a.cohort))[0];
  if (!app) {
    return (
      <div className="mx-auto max-w-md space-y-3 pt-8 text-center">
        <h1 className="font-jua text-2xl text-sky-ink">스터디 인증</h1>
        <p className="card text-slate-600">스터디 인증은 문풀반 RC 수업을 듣는 수강생이 쓰는 곳이에요.</p>
        <Link href="/class" className="btn-ghost inline-block">강의실로</Link>
      </div>
    );
  }
  const days = (await classDaysOf(app)).filter((d) => d <= today).sort().reverse().slice(0, 8);
  const proofs = (await listMyStudyProofs([app.id])).filter((p) => p.cohort === app.cohort);
  const urls = await photoUrls(proofs.flatMap((p) => p.photos));
  const viewOnly = await isViewOnly();
  const done = Object.fromEntries(proofs.map((p) => [p.day, { stuck: p.stuck, members: p.members ?? "", scope: p.scope ?? "", self: !!p.self }]));

  return (
    <div className="mx-auto max-w-md space-y-4 pt-8">
      <div className="text-center">
        <h1 className="flex items-center justify-center gap-2 font-jua text-[26px] text-sky-ink"><Icon name="people" size={34} />스터디 인증</h1>
        <p className="mt-1 text-sm text-[#6b93ad]">조 스터디는 <b>조장이 대표로</b> 하나만 올려요. 올리면 우리 조 스터디 완료!<br />조 스터디에 함께하지 못했다면 <b>셀프 스터디</b>로 혼자 올려요.</p>
      </div>
      {days.length === 0 ? <p className="card text-center text-slate-500">수업이 시작되면 여기에서 인증할 수 있어요.</p>
        : viewOnly ? <p className="card text-center text-slate-500">보기 전용 화면이라 올리기는 막혀 있어요. 학생에게는 조 스터디/셀프 스터디 · 날짜 · 사진 · 범위 · 함께한 조원 · 막힌 문제 번호 칸이 보여요.</p>
        : <StudyForm appId={app.id} days={days.map((d) => ({ day: d, label: specialDay(d) }))} done={done} defaultDay={days[0]} selfDefault={selfStudyDefault(app)} />}
      <section className="space-y-2">
        <h2 className="font-jua text-lg text-sky-ink">내 스터디 인증 <span className="text-sm font-normal text-slate-500">· {proofs.length}번</span></h2>
        {proofs.length === 0 && <p className="card text-center text-sm text-slate-500">아직 올린 인증이 없어요.</p>}
        {proofs.map((p) => (
          <div key={p.day} className="rounded-3xl bg-white p-4 shadow-[0_2px_0_#d5ecf9]">
            <p className="flex items-center justify-between font-bold text-sky-ink"><span>{specialDay(p.day)} <span className="ml-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-700">{p.self ? "셀프 스터디 완료" : "스터디 완료"}</span></span>
              {!viewOnly && <form action={removeStudyProof}><input type="hidden" name="day" value={p.day} /><button className="text-xs font-normal text-slate-400 underline">지우기</button></form>}
            </p>
            {p.scope && <p className="mt-1 text-sm text-slate-600">범위: {p.scope}</p>}
            {p.members && <p className="mt-1 text-sm text-slate-600">조원: {p.members}</p>}
            {p.stuck && <p className="mt-1 text-sm text-slate-600">막힌 문제: {p.stuck}</p>}
            <div className="mt-2 flex gap-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {p.photos.map((k, n) => urls.get(k) ? <a key={k} href={urls.get(k)} target="_blank" rel="noreferrer"><img src={urls.get(k)} alt={`스터디 사진 ${n + 1}`} className="h-20 w-20 rounded-xl object-cover ring-1 ring-sky-main" /></a> : null)}
            </div>
          </div>
        ))}
      </section>
      <p className="text-center"><Link href="/class" className="text-sm text-sky-deep underline">← 강의실로</Link></p>
    </div>
  );
}
