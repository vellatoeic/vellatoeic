import Link from "next/link";
import { listCohortApplications, listStudyProofs, photoUrls } from "@/lib/db";
import { stuckTally } from "@/lib/study";
import { specialDay } from "@/lib/special";
import { COURSES, TRACKS, TIME_SLOTS, KINDS } from "@/lib/config";
import { toggleStudyFeature } from "@/app/actions";

// 스터디 인증 날짜별 칸 (조 수 · 막힌 문제 번호 · 조별 표 · 사진). [스터디 인증] 화면은 모든 날짜, [오늘의 테스트]는 고른 날짜 하나만(day) 보여줘요 (2026-12-09 Vella).
export default async function StudyDays({ cohort, day }: { cohort: string; day?: string }) {
  const [apps, all] = await Promise.all([listCohortApplications(cohort), listStudyProofs(cohort)]);
  const proofs = day ? all.filter((p) => p.day === day) : all;
  const byId = new Map(apps.map((a) => [a.id, a] as const));
  const urls = await photoUrls(proofs.flatMap((p) => p.photos));
  const days = [...new Set(proofs.map((p) => p.day))].sort().reverse();
  return (
    <>
      {days.length === 0 && <p className="card text-center text-slate-500">{day ? "이 날 올라온 스터디 인증이 아직 없어요." : "아직 올라온 스터디 인증이 없어요."}</p>}
      {days.map((d) => {
        const list = proofs.filter((p) => p.day === d);
        const tally = stuckTally(list.map((p) => p.stuck));
        return (
          <section key={d} className="rounded-3xl bg-white p-4 shadow-sm">
            <h2 className="font-jua text-xl text-sky-ink">{specialDay(d)} <span className="text-sm font-normal text-slate-500">· 조 스터디 {list.filter((p) => !p.self).length}조 · 셀프 스터디 {list.filter((p) => p.self).length}명</span></h2>
            {tally.length > 0 && (
              <p className="mt-2 flex flex-wrap items-center gap-1.5 text-sm"><b className="text-slate-600">막힌 문제 <span className="text-xs font-normal text-slate-400">(번호 순서 · 2명 이상은 진하게)</span></b>
                {tally.map((r) => <span key={r.no} className={`rounded-full px-2.5 py-1 ${r.count >= 2 ? "bg-sky-deep font-bold text-white" : "bg-sky-soft text-sky-ink"}`}>{r.no}번 <b>{r.count}</b></span>)}
              </p>
            )}
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[700px] text-left text-sm">
                <thead className="text-xs text-slate-400"><tr><th className="py-1 pr-2">올린 학생</th><th className="pr-2">구분</th><th className="pr-2">반</th><th className="pr-2">범위</th><th className="pr-2">함께한 조원</th><th className="pr-2">막힌 문제</th><th>사진</th></tr></thead>
                <tbody>
                  {list.map((p) => {
                    const a = byId.get(p.app_id);
                    return (
                      <tr key={p.app_id} className="border-t border-sky-soft align-top">
                        <td className="py-2 pr-2 font-bold">{a ? <Link href={`/admin/students/${a.id}`} className="underline decoration-sky-main underline-offset-2">{a.name}</Link> : "?"}</td>
                        <td className="pr-2">{p.self ? <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-700">셀프</span> : <span className="rounded-full bg-sky-soft px-2 py-0.5 text-xs font-bold text-sky-ink">조장</span>}</td>
                        <td className="pr-2 text-slate-600">{a ? `${COURSES[a.course].label} ${TRACKS[a.track]} · ${a.slot ? TIME_SLOTS[a.slot] : "시간 미정"} · ${KINDS[a.kind].short}` : ""}</td>
                        <td className="pr-2 text-slate-600">{p.scope || "-"}</td>
                        <td className="pr-2 text-slate-600">{p.self ? "혼자" : p.members || "-"}</td>
                        <td className="pr-2 text-slate-600">{p.stuck || "-"}</td>
                        <td><span className="flex gap-1">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          {p.photos.map((k, n) => {
                            if (!urls.get(k)) return null;
                            const on = (p.featured ?? []).some((f) => f.endsWith(`/${k.split("/").pop()}`));
                            return (
                              <span key={k} className="grid justify-items-center gap-1">
                                <a href={urls.get(k)} target="_blank" rel="noreferrer"><img src={urls.get(k)} alt={`스터디 사진 ${n + 1}`} loading="lazy" className={`h-14 w-14 rounded-lg object-cover ring-2 ${on ? "ring-emerald-500" : "ring-sky-main/60"}`} /></a>
                                {p.id && (
                                  <form action={toggleStudyFeature}>
                                    <input type="hidden" name="id" value={p.id} /><input type="hidden" name="path" value={k} /><input type="hidden" name="on" value={on ? "0" : "1"} />
                                    <button className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${on ? "bg-emerald-500 text-white" : "bg-sky-soft text-sky-ink"}`}>{on ? "올림 · 내리기" : "소개에 올리기"}</button>
                                  </form>
                                )}
                              </span>
                            );
                          })}
                        </span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
    </>
  );
}
