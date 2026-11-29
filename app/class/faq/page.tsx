import Link from "next/link";
import { listFaq, studentFaq } from "@/lib/db";
import { activeStudentApps } from "@/lib/student";
import FaqList from "@/components/FaqList";
import FaqSearch from "@/components/FaqSearch";
import LoginCard from "../LoginCard";

export const dynamic = "force-dynamic";
export const metadata = { title: "수강생 자주 묻는 질문", robots: { index: false, follow: false } };

// 수강생 전용 자주 묻는 질문 (관리 [FAQ]에서 '수강생 전용'으로 둔 질문). 로그인한 수강생만 봐요.
// 출석·숙제·스티커판, 데일리 테스트, LC 음원, 특강, 강의실 비밀번호, 지난 강의처럼 수업 안쪽 이야기는 공개 화면에 두지 않아요.
export default async function ClassFaqPage() {
  const { loggedIn, apps } = await activeStudentApps();
  if (!loggedIn || apps.length === 0) return <div className="pt-12"><LoginCard next="/class" /></div>;
  const items = studentFaq(await listFaq());
  return (
    <div className="stagger wide space-y-6 pt-8">
      <div className="text-center">
        <p className="text-xs font-bold tracking-[0.12em] text-sky-deep">FOR STUDENTS</p>
        <h1 className="font-jua mt-1 text-4xl text-sky-ink">수강생 자주 묻는 질문</h1>
        <p className="mt-2 text-sm text-slate-500">출석 · 숙제 · 스티커판 · 테스트 · LC 음원 · 특강 · 지난 강의</p>
      </div>
      <FaqSearch items={items}>
        <FaqList items={items} />
      </FaqSearch>
      <p className="text-center text-sm"><Link href="/class" className="text-sky-deep underline underline-offset-2">강의실로 돌아가기</Link> · <Link href="/faq" className="text-sky-deep underline underline-offset-2">교재·신청 질문 보기</Link></p>
    </div>
  );
}
