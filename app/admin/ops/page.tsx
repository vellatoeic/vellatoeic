import Link from "next/link";
import LoginForm from "../LoginForm";
import AdminTabs from "../AdminTabs";
import Icon from "@/components/Icon";
import { isAdmin } from "@/lib/auth";
import { isPreview, listCohortApplications, listMissions } from "@/lib/db";
import { classCohortNow } from "@/lib/classCohort";
import { shiftMonth } from "@/lib/signupMonths";
import { heardTally, monthRows, studentKey } from "@/lib/ops";

export const dynamic = "force-dynamic";
export const metadata = { title: "운영 · 관리", robots: { index: false } };

const month = (c: string) => `${Number(c.slice(5, 7))}월`;
const card = "rounded-[20px] bg-white p-5 shadow-[0_2px_0_#d5ecf9]";

// 관리 [운영] (2026-12-14 Vella: 경로별 인원 집계 등 운영에 필요한 것을 한곳에). 보기만 하는 화면이에요.
export default async function OpsPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  if (!(await isAdmin())) return <LoginForm preview={isPreview} />;
  const now = await classCohortNow();
  const cohorts = [-2, -1, 0, 1].map((n) => shiftMonth(now, n));
  const picked = (await searchParams).c;
  const cohort = picked === "all" || (picked && cohorts.includes(picked)) ? picked : now;
  // 앞 달과 비교하려고 한 달 더 읽어요
  const lists = await Promise.all([shiftMonth(cohorts[0], -1), ...cohorts].map((c) => listCohortApplications(c)));
  const apps = lists.flat();
  const months = monthRows(cohorts, apps, (c) => shiftMonth(c, -1)).filter((m) => m.total + m.pending + m.refunded > 0);

  // 알게 된 경로: 고른 달(또는 전체) 납부 완료 학생의 소개 기록. 학생 한 명은 한 번만(가장 최근 기록).
  const paid = apps.filter((a) => (a.status === "paid" || a.status === "shipped") && (cohort === "all" ? cohorts.includes(a.cohort) : a.cohort === cohort));
  const missions = new Map((await listMissions(paid.map((a) => a.id))).map((m) => [m.app_id, m]));
  const byStudent = new Map<string, { name: string; heard_from: string | null; at: string }>();
  for (const a of [...paid].sort((x, y) => x.cohort.localeCompare(y.cohort))) {
    const m = missions.get(a.id);
    const before = byStudent.get(studentKey(a));
    if (m?.heard_from || !before) byStudent.set(studentKey(a), { name: a.name, heard_from: m?.heard_from ?? before?.heard_from ?? null, at: a.cohort });
  }
  const heard = heardTally([...byStudent.values()]);
  const top = Math.max(1, ...heard.rows.map((r) => r.names.length));
  const chip = (on: boolean) => `rounded-full px-3.5 py-1.5 text-sm font-bold ${on ? "bg-sky-deep text-white" : "bg-sky-soft text-sky-ink hover:bg-[#d9eefb]"}`;

  return (
    <div className="space-y-5 pt-6">
      <AdminTabs active="ops" />
      <div>
        <h1 className="font-jua text-3xl text-sky-ink">운영</h1>
        <p className="mt-1 text-sm text-slate-500">운영에 참고할 숫자를 한곳에 모았어요. 보기만 하는 화면이라 여기서 바뀌는 것은 없어요.</p>
      </div>

      <section className={card}>
        <h2 className="font-jua flex items-center gap-1.5 text-xl text-sky-ink"><Icon name="search" size={22} />벨라토익을 어떻게 알고 왔나요?</h2>
        <p className="mt-1 text-sm text-slate-500">첫 수업 미션 소개에서 학생이 고른 경로예요(여러 개 고를 수 있어 합계가 인원보다 많을 수 있어요). 납부 완료 학생 기준.</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {cohorts.map((c) => <Link key={c} href={`/admin/ops?c=${c}`} className={chip(cohort === c)}>{month(c)} 수강생</Link>)}
          <Link href="/admin/ops?c=all" className={chip(cohort === "all")}>최근 4달 전체</Link>
        </div>
        <p className="mt-3 text-sm text-sky-ink">대상 <b>{byStudent.size}명</b> 중 <b>{heard.answered}명</b> 응답{byStudent.size > heard.answered && <span className="text-slate-500"> · 아직 {byStudent.size - heard.answered}명 미응답</span>}</p>
        {heard.answered === 0 ? (
          <p className="mt-3 rounded-xl bg-[#f3f9fd] px-3 py-3 text-sm text-slate-500">아직 응답이 없어요. 이 칸은 2026-12-14에 생겼고, 학생이 첫 수업 미션 소개를 저장하면 여기에 쌓여요(1월 수업은 1/4 개강일부터).</p>
        ) : (
          <table className="mt-3 w-full text-sm">
            <tbody>
              {heard.rows.map((r) => (
                <tr key={r.label} className="border-t border-[#e6f4fc] align-top">
                  <td className="w-[11rem] py-2 pr-2 font-bold text-sky-ink">{r.label}</td>
                  <td className="w-16 py-2 pr-2 text-right font-jua text-lg text-sky-deep">{r.names.length}<span className="ml-0.5 text-xs font-normal text-slate-500">명</span></td>
                  <td className="w-12 py-2 pr-3 text-right text-xs text-slate-500">{Math.round((r.names.length / heard.answered) * 100)}%</td>
                  <td className="py-2">
                    <div className="h-2.5 overflow-hidden rounded-full bg-[#e6f4fc]"><i className="block h-full rounded-full bg-sky-deep" style={{ width: `${Math.round((r.names.length / top) * 100)}%` }} /></div>
                    {r.names.length > 0 && (
                      <details className="mt-1">
                        <summary className="cursor-pointer text-xs text-slate-500">이름 보기</summary>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">{r.names.join(" · ")}</p>
                        {r.notes.length > 0 && <p className="mt-1 text-xs leading-relaxed text-sky-ink">{r.notes.join(" / ")}</p>}
                      </details>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className={card}>
        <h2 className="font-jua flex items-center gap-1.5 text-xl text-sky-ink"><Icon name="doc" size={22} />달별 수강 인원</h2>
        <p className="mt-1 text-sm text-slate-500">납부 완료 학생을 한 명씩 센 숫자예요. 이어 듣는 학생 = 바로 앞 달에도 수강한 학생(개인번호 · 카카오·구글 계정 기준, 없으면 이름).</p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="text-left text-xs text-slate-500">
                <th className="py-1.5 pr-2">수강 월</th><th className="pr-2 text-right">수강생</th><th className="pr-2 text-right">현장</th><th className="pr-2 text-right">불라방</th>
                <th className="pr-2 text-right">시작반</th><th className="pr-2 text-right">문풀반</th><th className="pr-2 text-right">속성반</th>
                <th className="pr-2 text-right">이어 듣기</th><th className="pr-2 text-right">새 학생</th><th className="pr-2 text-right">입금 대기</th><th className="text-right">환불</th>
              </tr>
            </thead>
            <tbody>
              {months.map((m) => (
                <tr key={m.cohort} className="border-t border-[#e6f4fc]">
                  <td className="py-2 pr-2 font-bold text-sky-ink">{month(m.cohort)}{m.cohort === now && <span className="ml-1 rounded-full bg-sky-soft px-1.5 py-0.5 text-[11px] font-normal">수업 중</span>}</td>
                  <td className="pr-2 text-right font-jua text-lg text-sky-deep">{m.total}</td>
                  <td className="pr-2 text-right">{m.onsite}</td><td className="pr-2 text-right">{m.online}</td>
                  <td className="pr-2 text-right">{m.start}</td><td className="pr-2 text-right">{m.solve}</td><td className="pr-2 text-right">{m.intensive}</td>
                  <td className="pr-2 text-right">{m.again === null ? "-" : <>{m.again}{m.total > 0 && <span className="ml-1 text-xs text-slate-500">{Math.round((m.again / m.total) * 100)}%</span>}</>}</td>
                  <td className="pr-2 text-right">{m.fresh ?? "-"}</td>
                  <td className="pr-2 text-right">{m.pending || "-"}</td><td className="text-right">{m.refunded || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-slate-500">한 학생이 반을 두 개 신청했으면 한 명으로 세고, 반은 그중 하나로 세요.</p>
      </section>

      <section className={card}>
        <h2 className="font-jua flex items-center gap-1.5 text-xl text-sky-ink"><Icon name="link" size={22} />운영 바로가기</h2>
        <p className="mt-1 text-sm text-slate-500">여기저기 흩어져 있는 운영 화면이에요.</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {([
            ["/admin/students", "학생 명단", "등급 · 수강 이력 · 특이사항 · 소식 동의"],
            ["/admin/students?g=general", "지난 수강생 · 잠재 고객", "학생 명단에서 등급으로 골라 보기"],
            ["/admin/study", "스터디 인증", "문풀반 조별 인증 · 막힌 문제"],
            ["/admin/notices/preview", "매달 반복 공지 미리보기", "언제부터 · 누구에게 뜨는지"],
            ["/admin/view-as", "학생 화면으로 보기", "반별 학생 화면 미리보기"],
            ["/admin/receipt-bench", "수강증 속도 시험", "수강증 읽기 시간 · 정확도"],
            ["/admin#settings", "기본 설정 · 로그인 방식", "신청 관리 맨 아래 (계좌 · 단톡방 · 링크)"],
          ] as const).map(([href, title, sub]) => (
            <Link key={href} href={href} className="rounded-2xl bg-[#f3f9fd] px-4 py-3 hover:bg-[#e6f4fc]">
              <b className="block text-sky-ink">{title} <span className="text-sky-main">›</span></b>
              <span className="text-xs text-slate-500">{sub}</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
