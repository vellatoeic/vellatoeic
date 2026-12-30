import Link from "next/link";
import { redirect } from "next/navigation";
import { EARLY_PATH, COURSES, KINDS, cohortLabel, classSlotLabel, type CourseId } from "@/lib/config";
import { currentCohort, isPreview, listApplications } from "@/lib/db";
import { getViewing, isAdmin } from "@/lib/auth";
import { canWatch, isActive } from "@/lib/access";
import { classCohortNow } from "@/lib/classCohort";
import { viewAsStudent } from "@/app/actions";
import Icon from "@/components/Icon";
import LoginForm from "../LoginForm";
import StudentPicker from "./StudentPicker";

const APPLY_PREVIEWS: [label: string, form: string, done: string][] = [
  ["교재 미리 받기", `${EARLY_PATH}&preview=1`, "/my/preview"],
  ["현장", "/guide/onsite?preview=1", "/my/preview?desk=0"],
  ["후기 이벤트 할인", "/guide/onsite?preview=1&promo=1", "/my/preview?desk=0&promo=1"],
  ["불라방", "/guide/online?preview=1", "/my/preview?kind=online&pickup=delivery"],
];

export const dynamic = "force-dynamic";
export const metadata = { title: "학생 화면으로 보기 · vella_toeic", robots: { index: false } };

// 머리의 [학생 | 강사]에서 '학생'을 누르면 오는 곳 (2026-11-26 Vella: 강사 로그인 후 '학생'을 누르면 학생 모드로)
// 이미 어떤 학생 화면을 보고 있으면 바로 그 화면으로, 아니면 반별 빠른 보기 + 이름 검색으로 한 명을 골라요.
// 고르면 그 학생 화면을 보기 전용으로 열어요(vella_view, 학생 쪽 기록은 아무것도 안 바뀌어요).
export default async function ViewAsPage({ searchParams }: { searchParams: Promise<{ q?: string; pick?: string }> }) {
  if (!(await isAdmin())) return <LoginForm preview={isPreview} />;
  const { q = "", pick } = await searchParams;
  if (!pick && (await getViewing())) redirect("/go");

  const [classCohort, recruit] = await Promise.all([classCohortNow(), currentCohort()]);
  const cohorts = [...new Set([classCohort, recruit])].sort();
  // 강의실이 열린 학생(납부 완료·발송/수령 완료)만: 학생이 실제로 보는 화면과 같게
  const apps = (await listApplications())
    .filter((a) => cohorts.includes(a.cohort) && isActive(a) && canWatch(a))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  const quick = (Object.keys(COURSES) as CourseId[]).map((course) => ({ course, app: apps.find((a) => a.cohort === classCohort && a.course === course) ?? apps.find((a) => a.course === course) ?? null }));

  const ViewButton = ({ id, children, className }: { id: string; children: React.ReactNode; className: string }) => (
    <form action={viewAsStudent}>
      <input type="hidden" name="app_id" value={id} />
      <button className={className}>{children}</button>
    </form>
  );

  return (
    <div className="mx-auto max-w-2xl space-y-5 pt-8">
      <div>
        <h1 className="flex items-center gap-2 font-jua text-3xl text-sky-ink"><Icon name="people" size={34} />학생 화면으로 보기</h1>
        <p className="mt-1 text-sm text-slate-600">고른 학생이 보는 첫 화면·강의실을 그대로 봐요. <b>보기만 되고</b> 출석·숙제·테스트 같은 기록은 아무것도 바뀌지 않아요. 위쪽 띠의 [끝내기]나 [강사]로 돌아와요.</p>
      </div>

      <section className="card space-y-3">
        <p className="font-jua text-lg text-sky-ink">반별로 바로 보기 <span className="font-body text-sm font-normal text-slate-400">· {cohortLabel(classCohort)} 납부 완료 학생 중 최근 신청</span></p>
        <div className="grid gap-2 sm:grid-cols-3">
          {quick.map(({ course, app }) =>
            app ? (
              <ViewButton key={course} id={app.id} className="btn w-full flex-col !items-start !py-3 text-left">
                <span className="block font-jua text-lg">{COURSES[course].label} 학생으로</span>
                <span className="block text-xs font-normal opacity-90">{app.name} · {KINDS[app.kind].short}</span>
              </ViewButton>
            ) : (
              <p key={course} className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-400">{COURSES[course].label} · 납부 완료 학생 없음</p>
            ),
          )}
        </div>
      </section>

      {/* 교재 신청 화면 미리보기: 예시 학생이라 저장되지 않아요 (2026-12-28 Vella: 관리 화면에서 언제든) */}
      <section id="apply" className="card scroll-mt-24 space-y-3">
        <p className="font-jua text-lg text-sky-ink">신청 화면 미리보기 <span className="font-body text-sm font-normal text-slate-400">· 예시 학생 · 저장되지 않아요</span></p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {APPLY_PREVIEWS.map(([label, form, done]) => (
            <div key={label} className="space-y-2 rounded-2xl bg-sky-soft p-3 text-center">
              <p className="font-bold text-sky-ink">{label}</p>
              <Link href={form} prefetch={false} className="block rounded-xl bg-white py-2 text-sm font-bold text-sky-ink">신청서</Link>
              <Link href={done} prefetch={false} className="block rounded-xl bg-white py-2 text-sm font-bold text-sky-ink">제출 후 화면</Link>
            </div>
          ))}
        </div>
        <p className="text-xs text-slate-500">신청서에서 [예시 수강증으로 다음 화면 보기]를 누르면 수강증 없이 끝까지 볼 수 있어요.</p>
      </section>

      <StudentPicker
        rows={apps.map((a) => ({ id: a.id, name: a.name, depositor: a.depositor ?? "", meta: `${cohortLabel(a.cohort)} · ${KINDS[a.kind].short}`, klass: classSlotLabel(a) }))}
        initial={q.trim()} scope={cohorts.map(cohortLabel).join(" · ")} view={viewAsStudent}
      />
    </div>
  );
}
