import Link from "next/link";
import LoginForm from "../../LoginForm";
import { isAdmin } from "@/lib/auth";
import { isPreview, listCohortApplications, listNotices } from "@/lib/db";
import { classCohortNow } from "@/lib/classCohort";
import { scheduleDays } from "@/lib/classCalendar";
import { day4Of, noticeMatches } from "@/lib/notices";
import { withLinks } from "@/lib/noticeView";
import { specialDay } from "@/lib/special";
import { COURSES, TRACKS, TIME_SLOTS, KINDS, todayKST } from "@/lib/config";
import { NoticeBody, NoticeHeader } from "@/components/notices/NoticeContent";

export const dynamic = "force-dynamic";
export const metadata = { title: "공지 미리보기 · vella_toeic", robots: { index: false } };

// 매달 반복 공지 미리보기 (2026-12-04 Vella: 스터디 안내가 학생에게 어떻게 뜨는지 먼저 확인)
// 학생 팝업과 같은 모양으로 나란히 보여주고, 언제부터 · 누구에게 뜨는지 적어요. 보기만 하는 화면이라 아무것도 바뀌지 않아요.
export default async function NoticePreview() {
  if (!(await isAdmin())) return <LoginForm preview={isPreview} />;
  const today = todayKST();
  const cohort = await classCohortNow();
  const [all, apps] = await Promise.all([listNotices(), listCohortApplications(cohort)]);
  const students = apps.filter((a) => a.status === "paid" || a.status === "shipped");
  const notices = await withLinks(all.filter((n) => n.repeat_monthly));
  const day4 = day4Of(await scheduleDays(cohort, "solve-all"));
  const addDay = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
  const month = Number(cohort.slice(5, 7));

  return (
    <div className="space-y-5 pt-6">
      <div>
        <Link href="/admin/notices" className="text-sm text-sky-deep underline">← 공지 관리로</Link>
        <h1 className="mt-2 font-jua text-3xl text-sky-ink">매달 반복 공지 미리보기</h1>
        <p className="mt-1 text-sm text-slate-500">학생이 로그인하면 아래 모양 그대로 팝업으로 떠요. 이 화면은 보기만 하는 곳이라 눌러도 바뀌는 것은 없어요. 문구는 [공지 관리]에서 고쳐요.</p>
      </div>
      {notices.length === 0 && <p className="card text-center text-slate-500">매달 반복 공지가 없어요.</p>}
      <div className="grid gap-6 lg:grid-cols-2">
        {notices.map((n) => {
          const who = students.filter((s) => noticeMatches(n, [{ ...s, slot: s.slot ?? null }]));
          const from = n.repeat_after_week1 && day4 ? addDay(day4, 1) : null;
          // 반 · 시간 · 수강 형태별 인원
          const groups = new Map<string, number>();
          for (const s of who) { const k = `${COURSES[s.course].label} ${TRACKS[s.track]} · ${s.slot ? TIME_SLOTS[s.slot] : "시간 미정"} · ${KINDS[s.kind].label}`; groups.set(k, (groups.get(k) ?? 0) + 1); }
          return (
            <section key={n.id} className="space-y-3">
              <div className="rounded-2xl bg-white p-4 text-sm shadow-sm">
                <p className="font-bold text-sky-ink">{month}월 · 대상 {who.length}명</p>
                <p className="mt-1 text-slate-600">
                  {from ? <>4일차 수업({specialDay(day4!)}) 다음 날인 <b className="text-sky-deep">{specialDay(from)}</b>부터</> : <>학생 반 개강일부터</>} · 개강일부터 {n.repeat_days ?? 7}일 동안 · {n.popup ? "팝업으로 떠요" : "공지 목록에만 보여요"}
                  {from && from > today && <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-700">아직 안 떴어요</span>}
                  {from && from <= today && <span className="ml-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-700">지금 뜨는 중</span>}
                </p>
                <details className="mt-2">
                  <summary className="cursor-pointer text-xs text-sky-deep underline underline-offset-2">누가 보는지 (반별 인원)</summary>
                  <ul className="mt-1 space-y-0.5 text-xs text-slate-600">{[...groups].sort().map(([k, c]) => <li key={k}>{k} · {c}명</li>)}{groups.size === 0 && <li>이번 달 대상 학생이 없어요</li>}</ul>
                </details>
              </div>
              {/* 학생 팝업과 같은 모양 (휴대폰 너비) */}
              <div className="mx-auto flex w-full max-w-md flex-col overflow-hidden rounded-[28px] bg-white shadow-[0_18px_40px_rgba(31,90,128,.18)]">
                <NoticeHeader notice={n} page="1 / 1" />
                <NoticeBody notice={n} />
                <div className="flex gap-2 px-[18px] pb-4 pt-2.5">
                  {n.link_url && n.link_label && <a href={n.link_url} target="_blank" rel="noreferrer" className="grid place-items-center rounded-2xl bg-[#e2f7ee] px-3.5 py-3.5 font-jua text-[15px] text-[#2f9e6e]">{n.link_label}</a>}
                  <span className="flex-1 rounded-2xl bg-sky-deep py-3.5 text-center font-jua text-lg text-white shadow-[0_4px_0_#1f6f9d]">확인했어요 ✓</span>
                </div>
              </div>
              {!n.link_url && n.link_label && <p className="text-center text-xs font-bold text-red-600">링크 주소가 비어 있어 [{n.link_label}] 버튼이 안 보여요 · 기본 설정의 스터디 인증 게시판 주소를 확인해 주세요</p>}
            </section>
          );
        })}
      </div>
    </div>
  );
}
