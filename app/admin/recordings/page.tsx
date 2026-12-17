import Link from "next/link";
import { isAdmin } from "@/lib/auth";
import { canWatch } from "@/lib/access";
import { isPreview, listCohortApplications, listHomeworkPosts, listStamps, photoUrls } from "@/lib/db";
import { classCohortNow } from "@/lib/classCohort";
import { classDaysOf } from "@/lib/classCalendar";
import { COURSES, TIME_SLOTS, TRACKS, cohortSlots } from "@/lib/config";
import { REC_COUNT, recLabel, recordingDue, recordingsDone } from "@/lib/homeworkFormat";
import { studentDays } from "@/lib/studentDays";
import { dayLabelKo } from "@/lib/viewWindow";
import AdminTabs from "../AdminTabs";
import LoginForm from "../LoginForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "녹음 숙제 · vella_toeic", robots: { index: false } };

// 녹음 숙제 듣기 (SQL 111, 2026-12-16 Vella: 코멘트 없이 시작 · 사이트가 길이(3분 이상)와 빈 녹음을 검사하고, 쌤은 듣고 싶은 녹음만 골라 들어요)
export default async function Recordings({ searchParams }: { searchParams: Promise<{ d?: string; c?: string; t?: string }> }) {
  if (!(await isAdmin())) return <LoginForm preview={isPreview} />;
  const sp = await searchParams;
  const cohort = await classCohortNow();
  const apps = (await listCohortApplications(cohort)).filter(canWatch);
  const posts = await listHomeworkPosts(cohort);
  const rows = (await listStamps(apps.map((a) => a.id), true)).homework;
  // 수업일 계산은 반·과정마다 한 번만
  const dayCache = new Map<string, Promise<string[]>>();
  const daysFor = (course: string, track: string) => { const k = `${course}:${track}`; if (!dayCache.has(k)) dayCache.set(k, classDaysOf({ cohort, course, track } as Parameters<typeof classDaysOf>[0])); return dayCache.get(k)!; };
  const due = new Map<string, Set<string>>(); // 날짜 → 그날 녹음 숙제가 있는 학생
  for (const a of apps) {
    const mine = studentDays(await daysFor(a.course, a.track), a.created_at);
    const all = await daysFor(a.course, "all");
    for (const d of mine) if (recordingDue(posts, a, d, all)) { if (!due.has(d)) due.set(d, new Set()); due.get(d)!.add(a.id); }
  }
  const days = [...new Set([...due.keys(), ...rows.filter((h) => h.audios?.length).map((h) => h.day)])].sort().reverse();
  const d = days.includes(sp.d ?? "") ? sp.d! : days[0] ?? "";
  const course = sp.c === "start" || sp.c === "solve" || sp.c === "intensive" ? sp.c : "";
  const slots = cohortSlots(cohort);
  const slot = slots.find((x) => x === sp.t) ?? ""; // 시간대 탭 (2026-12-16 Vella: 학생이 늘어도 한 묶음씩 보게)
  const inTab = (id: string, c: string = course, t: string = slot) => { const a = byId.get(id); return !!a && (!c || a.course === c) && (!t || a.slot === t); };
  const byId = new Map(apps.map((a) => [a.id, a]));
  const lastAt = (h: (typeof rows)[number]) => (h.audios ?? []).map((x) => x.at).sort().at(-1) ?? "";
  const got = rows.filter((h) => h.day === d && h.audios?.length && inTab(h.app_id)).sort((x, y) => lastAt(y).localeCompare(lastAt(x)));
  const urls = await photoUrls(got.flatMap((h) => (h.audios ?? []).map((x) => x.path)));
  const doneIds = new Set(rows.filter((h) => h.day === d && recordingsDone(h.audios)).map((h) => h.app_id));
  const partOf = new Map(rows.filter((h) => h.day === d).map((h) => [h.app_id, h.audios?.length ?? 0]));
  const missing = [...(due.get(d) ?? [])].map((id) => byId.get(id)!).filter((a) => !doneIds.has(a.id) && inTab(a.id)).sort((x, y) => x.name.localeCompare(y.name, "ko"));
  const count = (c: string, t: string = slot) => rows.filter((h) => h.day === d && h.audios?.length && inTab(h.app_id, c, t)).length;
  const href = (day: string, c: string, t: string) => `/admin/recordings?d=${day}${c ? `&c=${c}` : ""}${t ? `&t=${t}` : ""}`;
  const chip = (on: boolean) => `rounded-full px-3 py-1.5 text-sm font-bold ${on ? "bg-sky-deep text-white" : "bg-white text-sky-ink"}`;
  const klass = (a: (typeof apps)[number]) => `${COURSES[a.course].label} ${TRACKS[a.track]}${a.slot ? ` · ${TIME_SLOTS[a.slot]}` : ""}`;
  const time = (iso?: string | null) => iso ? new Date(iso).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }) : "";

  return (
    <div className="space-y-5 pt-8">
      <AdminTabs active="stamps" />
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-jua text-2xl text-sky-ink">녹음 숙제</h2>
        <Link href={d ? `/admin/stamps?d=${d}` : "/admin/stamps"} className="text-sm text-sky-deep underline">← 출석·숙제로</Link>
      </div>
      <p className="text-sm text-slate-500">숙제 글의 LC에 &lsquo;녹음&rsquo;이 적힌 날이에요. <b className="text-amber-700">12/17 오후 전에 낸 녹음(webm)은 아이폰·사파리에서 '로딩 중'만 뜨고 안 들려요 → 컴퓨터 크롬에서 들어 주세요.</b> 그 뒤에 낸 녹음은 어디서나 들려요. 학생은 1번~{REC_COUNT}번으로 나눠 내요. 사이트가 녹음마다 30초 이상인지 · 빈 녹음이 아닌지만 검사해요(내용·발음은 못 봐요). 녹음 숙제가 있는 날은 사진 + 녹음 {REC_COUNT}개를 모두 내야 별이 붙어요. 녹음은 달이 지나면 숙제 사진과 함께 지워져요.</p>
      {days.length === 0 ? <p className="card text-center text-slate-500">아직 녹음 숙제가 없어요. 숙제 글의 LC 항목에 &lsquo;녹음&rsquo;이라고 쓰면 학생 숙제 칸에 녹음 칸이 생겨요.</p> : (
        <>
          <div className="flex flex-wrap gap-1.5">
            {days.map((x) => <Link key={x} href={href(x, course, slot)} className={chip(x === d)}>{dayLabelKo(x)}</Link>)}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {([["", "전체"], ["start", "시작반"], ["solve", "문풀반"], ["intensive", "속성반"]] as const).map(([c, label]) => <Link key={c} href={href(d, c, slot)} className={chip(c === course)}>{label} {count(c)}</Link>)}
            <span className="mx-1 self-center text-slate-300">|</span>
            {(["", ...slots] as string[]).map((t) => <Link key={t || "all"} href={href(d, course, t)} className={chip(t === slot)}>{t ? TIME_SLOTS[t as keyof typeof TIME_SLOTS] : "모든 시간"} {count(course, t)}</Link>)}
          </div>
          <section className="card space-y-3 !p-4">
            <h3 className="font-jua text-xl text-sky-ink">{dayLabelKo(d)} 녹음 낸 학생 {got.length}명 <span className="text-sm font-normal text-emerald-700">(다 낸 학생 {got.filter((h) => recordingsDone(h.audios)).length}명)</span> <span className="text-sm font-normal text-slate-500">· 최근에 낸 순서</span></h3>
            {got.length === 0 ? <p className="text-sm text-slate-500">아직 낸 학생이 없어요.</p> : slots.concat([null as never]).map((sl) => {
              const list = got.filter((h) => (byId.get(h.app_id)!.slot ?? null) === sl);
              if (list.length === 0) return null;
              return (
                <div key={String(sl)}>
                  <p className="mb-1 text-sm font-bold text-slate-500">{sl ? TIME_SLOTS[sl] : "시간 미정"} {list.length}명</p>
                  <ul className="divide-y divide-sky-soft">
                    {list.map((h) => { const a = byId.get(h.app_id)!; const n = h.audios?.length ?? 0; return (
                      <li key={h.app_id} className="py-2.5 text-sm">
                        <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                          <Link href={`/admin/students/${a.id}`} className="font-bold text-sky-ink underline underline-offset-2">{a.name}</Link>
                          <span className="text-xs text-slate-500">{klass(a)}</span>
                          <b className={recordingsDone(h.audios) ? "text-emerald-700" : "text-amber-600"}>{n}/{REC_COUNT}</b>
                          <span className="text-xs text-slate-400">{time(lastAt(h))}{h.pending === "photo" && <b className="ml-1 text-amber-600">· 사진 아직</b>}</span>
                        </p>
                        <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
                          {(h.audios ?? []).map((x) => { const u = urls.get(x.path); return (
                            <div key={x.n} className="flex items-center gap-2 rounded-xl bg-sky-soft/60 px-2 py-1">
                              <span className="w-20 shrink-0 text-xs font-bold tabular-nums text-sky-ink">{x.n}번 · {recLabel(x.secs)}</span>
                              {u ? <><audio controls preload="none" src={u} className="h-8 min-w-0 flex-1" />{x.path.endsWith(".webm") && <a href={u} target="_blank" rel="noreferrer" className="shrink-0 text-[11px] text-sky-deep underline" title="아이폰·사파리에서 안 들리면 컴퓨터 크롬에서 열어 주세요">새 창</a>}</> : <span className="text-xs text-slate-400">파일을 찾지 못했어요</span>}
                            </div>
                          ); })}
                        </div>
                      </li>
                    ); })}
                  </ul>
                </div>
              );
            })}
          </section>
          <details className="card !p-4" open={missing.length > 0 && missing.length <= 12}>
            <summary className="cursor-pointer font-jua text-lg text-sky-ink">녹음을 다 안 낸 학생 <span className={missing.length ? "text-red-500" : "text-slate-400"}>{missing.length}명</span></summary>
            {missing.length === 0 ? <p className="mt-2 text-sm text-slate-500">모두 냈어요.</p> : (
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{missing.map((a, i) => <span key={a.id}>{i > 0 && ", "}<Link href={`/admin/students/${a.id}`} className="underline decoration-sky-main underline-offset-2">{a.name}</Link><span className="text-xs text-slate-400"> {COURSES[a.course].label}{a.slot ? `·${TIME_SLOTS[a.slot]}` : ""}{partOf.get(a.id) ? ` ${partOf.get(a.id)}/${REC_COUNT}` : ""}</span></span>)}</p>
            )}
          </details>
        </>
      )}
    </div>
  );
}
