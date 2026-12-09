import Link from "next/link";
import LoginForm from "../LoginForm";
import AdminTabs from "../AdminTabs";
import { isAdmin } from "@/lib/auth";
import { isPreview, listCohortApplications } from "@/lib/db";
import { classCohortNow } from "@/lib/classCohort";
import { studyEligible } from "@/lib/study";
import StudyDays from "./StudyDays";

export const dynamic = "force-dynamic";
export const metadata = { title: "스터디 인증 · 관리", robots: { index: false } };

// 문풀반 스터디 인증 확인 (SQL 73·75): 조장이 대표로 올려요 → 날짜마다 인증한 조 수, 막힌 문제 번호(많은 순), 조별 사진 · 조원. 최신 날짜가 위.
export default async function StudyAdmin() {
  if (!(await isAdmin())) return <LoginForm preview={isPreview} />;
  const cohort = await classCohortNow();
  const apps = await listCohortApplications(cohort);
  const targets = apps.filter((a) => (a.status === "paid" || a.status === "shipped") && studyEligible(a));
  return (
    <div className="space-y-5 pt-6">
      <AdminTabs active="stamps" />
      <div>
        <Link href="/admin/stamps" className="text-sm text-sky-deep underline">← 출석·숙제로</Link> <Link href="/admin/tests" className="ml-2 text-sm text-sky-deep underline">오늘의 테스트에서 그날 것만 보기</Link>
        <h1 className="mt-2 font-jua text-3xl text-sky-ink">문풀반 스터디 인증</h1>
        <p className="mt-1 text-sm text-slate-500">{Number(cohort.slice(5, 7))}월 · 대상 {targets.length}명(문풀반 RC 수강생 + 속성반). 조 스터디는 <b>조장이 대표로</b> 하나만, 조 스터디에 못 온 학생은 <b>셀프 스터디</b>로 혼자 올려요(강의실의 [스터디 인증] · 스터디 공지의 [인증하러 가기]).<br />사진 아래 [소개에 올리기]를 누르면 둘러보기 지도의 YBM 서면센터 &lsquo;스터디 현장&rsquo; 층에 나와요. <b className="text-amber-700">얼굴이나 이름이 보이는 사진은 올리지 말아 주세요.</b></p>
      </div>
      <StudyDays cohort={cohort} />
    </div>
  );
}
