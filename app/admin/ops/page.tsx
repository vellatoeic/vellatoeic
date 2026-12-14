import Link from "next/link";
import LoginForm from "../LoginForm";
import AdminTabs from "../AdminTabs";
import Icon from "@/components/Icon";
import { isAdmin } from "@/lib/auth";
import { isPreview, getSetting, listAllLoginLinks, listApplications, listLeadNotes, listMissions, listProspects, listSpecialLectures, listSpecialRegistrations } from "@/lib/db";
import { classCohortNow } from "@/lib/classCohort";
import { shiftMonth } from "@/lib/signupMonths";
import { COURSES, TRACKS } from "@/lib/config";
import { parseAdminLogins } from "@/lib/socialLogin";
import { specialDay } from "@/lib/special";
import { safe } from "@/lib/safe";
import { buildLeads, heardTally, keepRow, studentKey } from "@/lib/ops";
import LeadTable from "./LeadTable";

export const dynamic = "force-dynamic";
export const metadata = { title: "운영 · 관리", robots: { index: false } };

const month = (c: string) => `${Number(c.slice(5, 7))}월`;
const card = "rounded-[20px] bg-white p-5 shadow-[0_2px_0_#d5ecf9]";

// 관리 [운영] (2026-12-14 Vella: 유입과 유지를 위한 탭 — 등록 경로 · 잠재 고객 · 이어 듣기). 달별 인원 숫자는 [신청 관리]에서 봐요.
export default async function OpsPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  if (!(await isAdmin())) return <LoginForm preview={isPreview} />;
  const now = await classCohortNow();
  const cohorts = [-2, -1, 0, 1].map((n) => shiftMonth(now, n));
  const picked = (await searchParams).c;
  const cohort = picked === "all" || (picked && cohorts.includes(picked)) ? picked : now;
  const all = await listApplications();
  const apps = all.filter((a) => a.cancel_reason !== "timeout"); // 30분 자동 취소는 빼요

  // 유지: 지난달 → 이번 달, 이번 달 → 다음 달
  const keeps = [keepRow(apps, shiftMonth(now, -1), now), keepRow(apps, now, shiftMonth(now, 1))].filter((k) => k.total > 0);

  // 유입: 잠재 고객 (특강만 들은 비수강생 + 가입만 한 사람). 관리자 계정은 빼요.
  const [prospects, links, notes, regs, events, adminRaw] = await Promise.all([
    safe("ops.prospects", () => listProspects(), []),
    safe("ops.links", () => listAllLoginLinks(), []),
    safe("ops.notes", () => listLeadNotes(), []),
    safe("ops.regs", () => listSpecialRegistrations(), []),
    safe("ops.events", () => listSpecialLectures(), []),
    safe("ops.admins", () => getSetting("admin_logins"), null),
  ]);
  const admins = parseAdminLogins(adminRaw);
  const skip = new Set(links.filter((l) => admins.some((x) => x.p === l.provider && x.sub === l.subject)).map((l) => l.account_id));
  const eventOf = new Map(events.map((e) => [e.id, e]));
  const leads = buildLeads({
    prospects, links, apps, notes, skip,
    specialsOf: (pid) => regs.filter((r) => r.prospect_id === pid && r.deposit !== "cancelled").map((r) => eventOf.get(r.special_lecture_id)).filter((e) => !!e).map((e) => `${specialDay(e!.event_date)} ${e!.title}`),
  });
  const special = leads.filter((l) => l.type === "special");
  const joined = special.filter((l) => l.joinedCohort);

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
        <p className="mt-1 text-sm text-slate-500">유입(어떻게 알고 왔는지 · 잠재 고객)과 유지(이어 듣기)를 한곳에서 봐요. 수강 인원 숫자는 [신청 관리]에 있어요.</p>
      </div>

      <section className={card}>
        <h2 className="font-jua flex items-center gap-1.5 text-xl text-sky-ink"><Icon name="search" size={22} />등록 경로 · 벨라토익을 어떻게 알고 왔나요?</h2>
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
        <h2 className="font-jua flex items-center gap-1.5 text-xl text-sky-ink"><Icon name="heart" size={22} />잠재 고객</h2>
        <p className="mt-1 text-sm text-slate-500">아직 수강 신청을 하지 않은 사람이에요. <b>특강 비수강생</b> = 수강 신청 없이 특강만 신청한 사람(이름 · 휴대폰 있음), <b>가입만 함</b> = 카카오·구글로 로그인만 하고 교재 신청을 안 한 사람(연락처 없음 · 숫자 파악용).</p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {([["특강 비수강생", special.length], ["그중 등록함", joined.length], ["소식 동의", leads.filter((l) => l.news).length], ["가입만 함", leads.filter((l) => l.type === "signup").length]] as const).map(([t, n]) => (
            <div key={t} className="rounded-2xl bg-[#f3f9fd] px-3 py-2.5"><span className="block text-xs text-slate-500">{t}</span><b className="font-jua text-2xl text-sky-deep">{n}</b><span className="ml-0.5 text-xs text-slate-500">명</span></div>
          ))}
        </div>
        <LeadTable leads={leads} />
      </section>

      <section className={card}>
        <h2 className="font-jua flex items-center gap-1.5 text-xl text-sky-ink"><Icon name="repeat" size={22} />이어 듣기</h2>
        <p className="mt-1 text-sm text-slate-500">앞 달 수강생(납부 완료) 중 다음 달도 신청한 학생이에요(입금 대기 포함 · 개인번호 → 카카오·구글 계정 → 이름으로 같은 학생을 찾아요).</p>
        {keeps.length === 0 && <p className="mt-3 rounded-xl bg-[#f3f9fd] px-3 py-3 text-sm text-slate-500">아직 비교할 달이 없어요.</p>}
        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          {keeps.map((k) => (
            <div key={k.to} className="rounded-2xl bg-[#f3f9fd] p-4">
              <p className="font-bold text-sky-ink">{month(k.from)} → {month(k.to)}{k.from === now && <span className="ml-1.5 rounded-full bg-white px-2 py-0.5 text-[11px] font-normal text-slate-500">신청 받는 중</span>}</p>
              <p className="mt-1"><b className="font-jua text-3xl text-sky-deep">{k.stay}</b><span className="text-sm text-slate-500"> / {k.total}명 · {Math.round((k.stay / k.total) * 100)}%</span></p>
              <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white"><i className="block h-full rounded-full bg-sky-deep" style={{ width: `${Math.round((k.stay / k.total) * 100)}%` }} /></div>
              {k.left.length > 0 && (
                <details className="mt-2">
                  <summary className="cursor-pointer text-sm text-sky-ink">아직 {month(k.to)} 신청이 없는 학생 {k.left.length}명</summary>
                  <p className="mt-1.5 flex flex-wrap gap-x-2.5 gap-y-1 text-sm">
                    {k.left.map((a) => <Link key={a.id} href={`/admin/students/${a.id}`} className="text-sky-deep underline">{a.name}<span className="ml-0.5 text-xs text-slate-500 no-underline">{COURSES[a.course as keyof typeof COURSES]?.label} {TRACKS[a.track as keyof typeof TRACKS] ?? ""}</span></Link>)}
                  </p>
                </details>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className={card}>
        <h2 className="font-jua flex items-center gap-1.5 text-xl text-sky-ink"><Icon name="link" size={22} />운영 바로가기</h2>
        <p className="mt-1 text-sm text-slate-500">여기저기 흩어져 있는 운영 화면이에요.</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {([
            ["/admin/students", "학생 명단", "등급 · 수강 이력 · 특이사항 · 소식 동의"],
            ["/admin/students?g=general", "지난 수강생", "학생 명단에서 등급으로 골라 보기"],
            ["/admin/special", "특강 관리", "특강 신청 명단 · 비수강생"],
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
