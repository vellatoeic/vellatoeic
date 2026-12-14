import Link from "next/link";
import { isAdmin } from "@/lib/auth";
import { canWatch } from "@/lib/access";
import { COURSES, TIME_SLOTS, TRACKS, dayLabel } from "@/lib/config";
import { classCohortNow } from "@/lib/classCohort";
import { isPreview, listCohortApplications, listHomeworkFeedback, listStamps, photoUrls } from "@/lib/db";
import AdminTabs from "../AdminTabs";
import LoginForm from "../LoginForm";
import Reviewer, { type Pin, type ReviewItem } from "./Reviewer";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false } };

// 숙제 사진 검사 (2026-12-02): 그날 사진으로 낸 숙제를 한 장씩 넘겨 보고, 사진의 한 부분을 눌러 코멘트를 달아요.
// 날짜(사진이 있는 수업일)를 고른 뒤 '반 · 시간대' 묶음(시작반 오전 · 시작반 저녁 · 문풀반 오전 …)을 눌러 그 묶음만 검사해요. 순서: 오전 → 저녁, 반, 이름.
export default async function HomeworkReview({ searchParams }: { searchParams: Promise<{ d?: string; c?: string; t?: string; all?: string }> }) {
  if (!(await isAdmin())) return <LoginForm preview={isPreview} />;
  const sp = await searchParams;
  const cohort = await classCohortNow();
  const apps = (await listCohortApplications(cohort)).filter(canWatch);
  const byId = new Map(apps.map((a) => [a.id, a]));
  const rows = (await listStamps(apps.map((a) => a.id))).homework.filter((h) => (h.photos?.length ?? 0) > 0 && byId.has(h.app_id));
  const days = [...new Set(rows.map((h) => h.day))].sort().reverse();
  const d = days.includes(sp.d ?? "") ? sp.d! : days[0] ?? "";
  const course = sp.c === "start" || sp.c === "solve" || sp.c === "intensive" ? sp.c : "";
  const slot = sp.t === "am" || sp.t === "af" || sp.t === "pm" ? sp.t : "";
  const all = sp.all === "1"; // 기본: 아직 안 본 숙제(+ 학생 답글이 달린 숙제)만
  const feedbackAll = await listHomeworkFeedback(rows.filter((h) => h.day === d).map((h) => h.app_id));
  const replied = new Set(feedbackAll.filter((f) => f.day === d && f.reply).map((f) => f.app_id));
  const dayRows = rows.filter((h) => h.day === d);
  const ofDay = all ? dayRows : dayRows.filter((h) => !h.reviewed_at || replied.has(h.app_id));
  const picked = ofDay
    .filter((h) => { const a = byId.get(h.app_id)!; return (!course || a.course === course) && (!slot || a.slot === slot); })
    .sort((x, y) => { const a = byId.get(x.app_id)!, b = byId.get(y.app_id)!; return (a.slot ?? "z").localeCompare(b.slot ?? "z") || a.course.localeCompare(b.course) || a.name.localeCompare(b.name, "ko"); });
  const urls = await photoUrls(picked.flatMap((h) => h.photos ?? []));
  const items: ReviewItem[] = picked.flatMap((h) => {
    const a = byId.get(h.app_id)!;
    const list = (h.photos ?? []).filter((p) => urls.has(p));
    return list.map((path, n) => ({ key: path, reviewed: !!h.reviewed_at, appId: a.id, day: h.day, path, url: urls.get(path)!, name: a.name, klass: `${COURSES[a.course].label}${a.track !== "all" ? ` ${TRACKS[a.track]}` : ""}`, slot: a.slot ? TIME_SLOTS[a.slot] : "시간 미정", n: n + 1, of: list.length }));
  });
  const pins: Record<string, Pin[]> = {};
  for (const f of feedbackAll) (pins[f.photo_path] ??= []).push({ id: f.id, x: f.x, y: f.y, body: f.body, reply: f.reply ?? null });
  const count = (c: string, t: string) => ofDay.filter((h) => { const a = byId.get(h.app_id)!; return (!c || a.course === c) && (!t || a.slot === t); }).length;
  const href = (o: { d?: string; c?: string; t?: string; all?: boolean }) => `/admin/homework?d=${o.d ?? d}&c=${o.c ?? course}&t=${o.t ?? slot}${(o.all ?? all) ? "&all=1" : ""}`;
  const chip = (on: boolean) => `rounded-full px-3 py-1.5 text-sm font-bold ${on ? "bg-sky-deep text-white" : "bg-white text-sky-ink"}`;

  return (
    <div className="space-y-4 pt-8">
      <AdminTabs active="stamps" />
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-jua text-2xl text-sky-ink">숙제 사진 검사</h2>
        <Link href="/admin/stamps" className="text-sm text-sky-deep underline">← 출석·숙제로</Link>
      </div>
      {days.length === 0 ? <p className="card text-center text-slate-500">아직 사진으로 낸 숙제가 없어요. 학생이 스티커판에서 [숙제 사진 올리기]로 내면 여기에 모여요.</p> : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {days.slice(0, 8).map((x) => <Link key={x} href={href({ d: x })} className={chip(x === d)}>{dayLabel(x)} 수업 <span className="font-normal opacity-80">{rows.filter((h) => h.day === x).length}</span></Link>)}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link href={href({ all: false })} className={chip(!all)}>안 본 숙제 <span className="font-normal opacity-80">{dayRows.filter((h) => !h.reviewed_at || replied.has(h.app_id)).length}</span></Link>
            <Link href={href({ all: true })} className={chip(all)}>전체 <span className="font-normal opacity-80">{dayRows.length}</span></Link>
            {replied.size > 0 && <span className="rounded-full bg-amber-100 px-3 py-1.5 text-sm font-bold text-amber-700">학생 답글 {replied.size}명</span>}
            <span className="text-xs text-slate-500">도장 {dayRows.filter((h) => h.stamp === "good").length} · 피드백 {dayRows.filter((h) => h.reviewed_at && h.stamp !== "good").length}</span>
          </div>
          {/* 반 · 시간대별로 나눠 검사 (2026-12-04 Vella): 묶음을 누르면 그 반 · 그 시간대 숙제만 한 장씩 넘겨 봐요. 숫자 = 그 묶음의 학생 수 */}
          <div className="rounded-3xl bg-white p-3 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold text-sky-ink">반 · 시간대별로 보기</p>
              <span className="text-sm text-slate-500">지금 보는 묶음: 학생 {picked.length}명 · 사진 {items.length}장</span>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              <Link href={href({ c: "", t: "" })} className={`rounded-2xl px-3 py-2.5 text-center text-sm font-bold ${!course && !slot ? "bg-sky-deep text-white" : "bg-sky-soft text-sky-ink"}`}>전체 <span className="font-normal opacity-80">{count("", "")}명</span></Link>
              {(["start", "solve", "intensive"] as const).flatMap((c) => (["am", "af", "pm"] as const).map((t) => ({ c, t, n: count(c, t) }))).filter((g) => g.n > 0 || (g.c === course && g.t === slot)).map((g) => (
                <Link key={`${g.c}-${g.t}`} href={href({ c: g.c, t: g.t })} className={`rounded-2xl px-3 py-2.5 text-center text-sm font-bold ${course === g.c && slot === g.t ? "bg-sky-deep text-white" : "bg-sky-soft text-sky-ink"}`}>
                  {COURSES[g.c].label} · {TIME_SLOTS[g.t]} <span className="font-normal opacity-80">{g.n}명</span>
                </Link>
              ))}
            </div>
            {count("", "") === 0 && <p className="mt-2 text-center text-sm text-slate-500">{all ? "이 날 사진으로 낸 숙제가 없어요." : "안 본 숙제가 없어요. 모두 검사했어요!"}</p>}
          </div>
          <Reviewer key={`${d}-${course}-${slot}-${all}`} items={items} pins={pins} />
        </>
      )}
    </div>
  );
}
