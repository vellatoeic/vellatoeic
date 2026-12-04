import Link from "next/link";
import LoginForm from "../LoginForm";
import AdminTabs from "../AdminTabs";
import { isAdmin } from "@/lib/auth";
import { isPreview, listCohortApplications, listStudyProofs, photoUrls } from "@/lib/db";
import { classCohortNow } from "@/lib/classCohort";
import { studyEligible, stuckTally } from "@/lib/study";
import { specialDay } from "@/lib/special";
import { COURSES, TRACKS, TIME_SLOTS, KINDS } from "@/lib/config";
import { toggleStudyFeature } from "@/app/actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "스터디 인증 · 관리", robots: { index: false } };

// 문풀반 스터디 인증 확인 (SQL 73): 날짜마다 인증한 학생 수 / 대상 수, 막힌 문제 번호(많은 순), 학생별 사진. 최신 날짜가 위.
export default async function StudyAdmin() {
  if (!(await isAdmin())) return <LoginForm preview={isPreview} />;
  const cohort = await classCohortNow();
  const [apps, proofs] = await Promise.all([listCohortApplications(cohort), listStudyProofs(cohort)]);
  const targets = apps.filter((a) => (a.status === "paid" || a.status === "shipped") && studyEligible(a));
  const byId = new Map(apps.map((a) => [a.id, a] as const));
  const urls = await photoUrls(proofs.flatMap((p) => p.photos));
  const days = [...new Set(proofs.map((p) => p.day))].sort().reverse();
  return (
    <div className="space-y-5 pt-6">
      <AdminTabs active="stamps" />
      <div>
        <Link href="/admin/stamps" className="text-sm text-sky-deep underline">← 출석·숙제로</Link>
        <h1 className="mt-2 font-jua text-3xl text-sky-ink">문풀반 스터디 인증</h1>
        <p className="mt-1 text-sm text-slate-500">{Number(cohort.slice(5, 7))}월 · 대상 {targets.length}명(문풀반 RC 수강생 + 속성반). 학생은 강의실의 [스터디 인증]이나 스터디 공지의 [인증하러 가기]에서 올려요.<br />학생이 '올려도 좋아요'라고 한 사진만 [소개에 올리기]가 보여요. 누르면 둘러보기 지도의 YBM 서면센터 화면에 나와요. <b className="text-amber-700">얼굴이나 이름이 보이는 사진은 올리지 말아 주세요.</b></p>
      </div>
      {days.length === 0 && <p className="card text-center text-slate-500">아직 올라온 스터디 인증이 없어요.</p>}
      {days.map((d) => {
        const list = proofs.filter((p) => p.day === d);
        const tally = stuckTally(list.map((p) => p.stuck));
        const doneIds = new Set(list.map((p) => p.app_id));
        const missing = targets.filter((a) => !doneIds.has(a.id));
        return (
          <section key={d} className="rounded-3xl bg-white p-4 shadow-sm">
            <h2 className="font-jua text-xl text-sky-ink">{specialDay(d)} <span className="text-sm font-normal text-slate-500">· 인증 {list.length}명 / 대상 {targets.length}명</span></h2>
            {tally.length > 0 && (
              <p className="mt-2 flex flex-wrap items-center gap-1.5 text-sm"><b className="text-slate-600">막힌 문제</b>
                {tally.map((r) => <span key={r.no} className={`rounded-full px-2.5 py-1 ${r.count >= 2 ? "bg-sky-deep font-bold text-white" : "bg-sky-soft text-sky-ink"}`}>{r.no}번 <b>{r.count}</b></span>)}
              </p>
            )}
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="text-xs text-slate-400"><tr><th className="py-1 pr-2">학생</th><th className="pr-2">반</th><th className="pr-2">막힌 문제</th><th className="pr-2">사진</th><th>소개 화면</th></tr></thead>
                <tbody>
                  {list.map((p) => {
                    const a = byId.get(p.app_id);
                    return (
                      <tr key={p.app_id} className="border-t border-sky-soft align-top">
                        <td className="py-2 pr-2 font-bold">{a ? <Link href={`/admin/students/${a.id}`} className="underline decoration-sky-main underline-offset-2">{a.name}</Link> : "?"}</td>
                        <td className="pr-2 text-slate-600">{a ? `${COURSES[a.course].label} ${TRACKS[a.track]} · ${a.slot ? TIME_SLOTS[a.slot] : "시간 미정"} · ${KINDS[a.kind].short}` : ""}</td>
                        <td className="pr-2 text-slate-600">{p.stuck || "-"}</td>
                        <td className="pr-2"><span className="flex gap-1">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          {p.photos.map((k, n) => {
                            if (!urls.get(k)) return null;
                            const on = (p.featured ?? []).some((f) => f.endsWith(`/${k.split("/").pop()}`));
                            return (
                              <span key={k} className="grid justify-items-center gap-1">
                                <a href={urls.get(k)} target="_blank" rel="noreferrer"><img src={urls.get(k)} alt={`스터디 사진 ${n + 1}`} loading="lazy" className={`h-14 w-14 rounded-lg object-cover ring-2 ${on ? "ring-emerald-500" : "ring-sky-main/60"}`} /></a>
                                {p.share_ok && p.id && (
                                  <form action={toggleStudyFeature}>
                                    <input type="hidden" name="id" value={p.id} /><input type="hidden" name="path" value={k} /><input type="hidden" name="on" value={on ? "0" : "1"} />
                                    <button className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${on ? "bg-emerald-500 text-white" : "bg-sky-soft text-sky-ink"}`}>{on ? "올림 · 내리기" : "소개에 올리기"}</button>
                                  </form>
                                )}
                              </span>
                            );
                          })}
                        </span></td>
                        <td>{p.share_ok ? <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-700">올려도 좋아요</span> : <span className="text-xs text-slate-400">비공개</span>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {missing.length > 0 && (
              <details className="mt-2">
                <summary className="cursor-pointer text-xs text-sky-deep underline underline-offset-2">아직 안 올린 학생 {missing.length}명</summary>
                <p className="mt-1 text-sm text-slate-600">{missing.map((a, i) => <span key={a.id}>{i > 0 && ", "}<Link href={`/admin/students/${a.id}`} className="underline decoration-sky-main underline-offset-2">{a.name}</Link></span>)}</p>
              </details>
            )}
          </section>
        );
      })}
    </div>
  );
}
