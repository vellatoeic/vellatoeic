import Link from "next/link";
import Icon from "@/components/Icon";
import LiveEnter from "@/components/LiveEnter";
import Reload from "@/components/Reload";
import StudentTabBar from "@/components/StudentTabBar";
import StudentLogin from "@/app/class/StudentLogin";
import { activeStudentApps } from "@/lib/student";
import { studentDashboard } from "@/lib/dashboard";
import { safe } from "@/lib/safe";

export const dynamic = "force-dynamic";
export const metadata = { title: "라이브 · vella_toeic", robots: { index: false } };

// 아래 메뉴 [라이브] (2026-12-22 Vella): 지금 들어갈 라이브 하나만 크게. 규칙은 강의실·첫 화면의 라이브 버튼과 같아요(lib/dashboard.ts).
export default async function LivePage() {
  const { apps } = await activeStudentApps();
  if (apps.length === 0) return <StudentLogin next="/live" note="로그인하면 오늘 라이브로 바로 들어가요." />;
  const d = await safe("live.dashboard", () => studentDashboard(), null, 6000);
  const box = "rounded-[24px] px-5 py-7 text-center";
  return (
    <div className="mx-auto max-w-[680px] space-y-4 pt-8">
      <h1 className="flex items-center gap-2 font-jua text-3xl text-sky-ink"><Icon name="live" size={36} />라이브</h1>
      {!d ? (
        <div className={`${box} bg-white text-slate-600 shadow-[0_2px_0_#d5ecf9]`}>
          <p className="font-jua text-xl text-sky-ink">지금은 들어갈 라이브가 없어요</p>
          <p className="mt-1 text-sm">수업 중인 달의 납부 완료 수강생에게 수업 시간에 열려요.</p>
        </div>
      ) : d.live.open && d.live.link ? (
        <>
          <LiveEnter href={d.live.link} copy={d.app.kind === "online" ? d.app.name : undefined} className={`${box} block bg-[#e5484d] text-white shadow-[0_6px_0_#b9383c]`}>
            <span className="flex items-center justify-center gap-2 font-jua text-3xl"><Icon name="livedot" size={32} className="vt-pulse" />라이브 입장</span>
            <span className="mt-1 block text-sm">{d.live.label} · 눌러서 입장해요</span>
          </LiveEnter>
          {d.app.kind === "online" && <p className="rounded-2xl bg-[#fff8dc] px-3 py-2 text-center text-sm leading-relaxed text-[#7a5a00]">입장하면 유튜브 채팅창에 <b>이름({d.app.name})</b>을 남겨 주세요. 버튼을 누르면 이름이 복사돼요!</p>}
        </>
      ) : d.live.open ? (
        <div className={`${box} border border-red-200 bg-[#fff1f1] text-red-600`}>
          <p className="flex items-center justify-center gap-2 font-jua text-2xl"><Icon name="livedot" size={28} className="vt-pulse" />라이브 곧 시작</p>
          <p className="mt-1 text-sm">{d.live.label} · 링크가 올라오면 여기서 바로 입장해요.</p>
          <Reload label="링크 올라왔는지 확인하기" className="mt-3 rounded-full bg-white px-4 py-1.5 text-sm font-bold text-red-600 shadow-sm" />
        </div>
      ) : (
        <div className={`${box} bg-white text-slate-600 shadow-[0_2px_0_#d5ecf9]`}>
          <p className="font-jua text-xl text-sky-ink">지금은 수업 시간이 아니에요</p>
          <p className="mt-1 text-sm">{d.live.next ? `다음 라이브: ${d.live.next}` : "다음 수업 일정이 아직 없어요."}</p>
        </div>
      )}
      <Link href="/class" className="block text-center text-sm font-bold text-sky-deep underline">지난 수업 강의는 강의실 스티커판에서 봐요</Link>
      <StudentTabBar />
    </div>
  );
}
