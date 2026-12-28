import Icon from "@/components/Icon";
import { BOOKS, isDeskPickup, CLASSROOM, COURSES, TRACKS, TRACK_ORDER, cohortLabel, slotTag, slotIcon, TIME_SLOTS, type BookId, type CourseId, type TimeSlot } from "@/lib/config";
import { listCohortApplications, currentCohort, isPreview, type Application } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import LoginForm from "../LoginForm";
import AdminTabs from "../AdminTabs";
import PrintButton from "./PrintButton";
import Link from "next/link";
import { isActive } from "@/lib/access";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false } };

const SLOTS: TimeSlot[] = ["am", "af", "pm"]; // 오후반은 방학 시간표 달에만 학생이 있어요 (없는 시간대는 안 보여요)

function bookCount(apps: Application[]) {
  const n: Partial<Record<BookId, number>> = {};
  for (const a of apps) for (const b of a.books) n[b] = (n[b] ?? 0) + 1;
  return (Object.keys(BOOKS) as BookId[]).filter((b) => n[b]).map((b) => `${BOOKS[b]} ${n[b]}권`);
}

function Table({ apps }: { apps: Application[] }) {
  const sorted = [...apps].sort((a, b) => b.created_at.localeCompare(a.created_at)); // 최신 신청이 위
  return (
    <table className="mt-3 w-full text-left text-[15px]">
      <thead>
        <tr className="border-b border-sky-main text-sm text-slate-500">
          <th className="w-8 py-2">✓</th>
          <th className="py-2">이름</th>
          <th className="py-2">교재</th>
          <th className="py-2 text-right">납부</th>
        </tr>
      </thead>
      <tbody>
        {sorted.map((a) => (
          <tr key={a.id} className={`border-b border-sky-soft ${a.status === "pending" ? "bg-amber-50" : ""}`}>
            <td className="py-2"><span className="inline-block h-4 w-4 rounded border-2 border-sky-main" /></td>
            <td className="py-2">
              {a.name}
              {a.depositor !== a.name && <span className="ml-1 text-xs text-slate-400">({a.depositor})</span>}{a.continuing && a.course === "start" && <span className="ml-1.5 rounded-full bg-yellow-100 px-2 py-0.5 text-xs font-bold text-yellow-800">지난달 교재 지참</span>}
              <span className="ml-1.5 text-xs text-slate-400">{new Date(a.created_at).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric" })}</span>
            </td>
            <td className="py-2 text-sm text-slate-600">{a.books.map((b) => BOOKS[b]).join(", ")}</td>
            <td className={`py-2 text-right font-bold ${a.status === "pending" ? "text-amber-600" : "text-sky-deep"}`}>
              {a.status === "pending" ? "미납" : "완료"}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default async function Roster({ searchParams }: { searchParams: Promise<{ t?: string; co?: string }> }) {
  if (!(await isAdmin())) return <LoginForm preview={isPreview} />;
  const cohort = await currentCohort();
  const apps = (await listCohortApplications(cohort)).filter(isActive);
  const allOnsite = apps.filter((a) => a.kind === "onsite");
  // 데스크에서 미리 받는 학생은 첫날 지급 명단·권수에서 빼고 아래에 이름만 (교재가 두 번 준비되지 않게, 2026-12-28)
  const early = allOnsite.filter(isDeskPickup);
  const onsite = allOnsite.filter((a) => !isDeskPickup(a));
  // 화면은 탭으로 한 묶음씩 (2026-12-16 Vella) — 시간대 탭 → 반 탭. 인쇄는 탭과 상관없이 예전처럼 전체/시간대별로 다 나와요(숨긴 칸은 화면에서만 숨김)
  const sp = await searchParams;
  const slotKeys: string[] = ([...SLOTS, null] as (TimeSlot | null)[]).filter((sl) => onsite.some((a) => (a.slot ?? null) === sl)).map((sl) => sl ?? "none");
  const tSel = sp.t === "all" || slotKeys.includes(sp.t ?? "") ? sp.t! : slotKeys[0] ?? "all";
  const inTab = onsite.filter((a) => tSel === "all" || (a.slot ?? "none") === tSel);
  const courseKeys = (Object.keys(COURSES) as CourseId[]).filter((x) => inTab.some((a) => a.course === x));
  const coSel = courseKeys.includes(sp.co as CourseId) ? sp.co! : "all";
  const tabHref = (t: string, co: string) => `/admin/roster?t=${t}${co !== "all" ? `&co=${co}` : ""}`;
  const off = "hidden print:block"; // 고르지 않은 칸: 화면에서만 숨겨요

  return (
    <div className="space-y-6 pt-8">
      <AdminTabs active="roster" />

      <div className="flex items-end justify-between">
        <div>
          <p className="text-slate-500">{cohortLabel(cohort)}</p>
          <h2 className="font-jua text-3xl text-sky-ink">첫날 {CLASSROOM} 교재 지급 명단</h2>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          {SLOTS.filter((sl) => onsite.some((a) => a.slot === sl)).map((sl) => <PrintButton key={sl} slot={sl} label={`${TIME_SLOTS[sl]}만 인쇄`} />)}
          <PrintButton label="전체 인쇄" />
        </div>
      </div>

      {slotKeys.length > 0 && (
        <div className="space-y-2 print:hidden">
          <div className="flex flex-wrap gap-2">
            {[...slotKeys, "all"].map((k) => { const n = onsite.filter((a) => k === "all" || (a.slot ?? "none") === k).length; return (
              <a key={k} href={tabHref(k, "all")} aria-current={k === tSel ? "page" : undefined} className={`min-w-[7rem] flex-1 rounded-2xl px-3 py-3 text-center font-jua text-lg ${k === tSel ? "bg-sky-deep text-white shadow" : "bg-white text-sky-ink ring-1 ring-sky-main"}`}>
                {k !== "all" && <Icon name={slotIcon(k === "none" ? null : (k as TimeSlot))} size={20} className="mr-1" />}{k === "all" ? "전체" : slotTag(k === "none" ? null : (k as TimeSlot))} <span className="text-base">{n}명</span>
              </a>
            ); })}
          </div>
          {courseKeys.length > 1 && (
            <div className="flex flex-wrap gap-1.5 text-sm">
              {["all", ...courseKeys].map((v) => <a key={v} href={tabHref(tSel, v)} aria-current={v === coSel ? "page" : undefined} className={`rounded-full px-4 py-2 font-bold ${v === coSel ? "bg-sky-ink text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"}`}>{v === "all" ? "모든 반" : COURSES[v as CourseId].label} <span className="font-normal opacity-80">{inTab.filter((a) => v === "all" || a.course === v).length}</span></a>)}
            </div>
          )}
        </div>
      )}

      <div className="card" data-slot-part="other">
        <p className="font-jua text-lg text-sky-ink">준비할 교재 전체 (현장 · 납부 완료 기준)</p>
        <p className="mt-1 text-slate-700">{bookCount(onsite.filter((a) => a.status !== "pending")).join(" · ") || "아직 없어요"}</p>
        <p className="mt-2 text-sm text-amber-700">
          미납 {onsite.filter((a) => a.status === "pending").length}명은 노란색으로 표시돼요.<br />납부 확인 후 지급하세요.
        </p>
      </div>

      {early.length > 0 && (
        <div className="card text-sm" data-slot-part="other">
          <p className="font-jua text-lg text-sky-ink">데스크에서 미리 받는 현장 학생 {early.length}명</p>
          <p className="mt-1 text-slate-600">첫날 강의실 교재 권수에서 뺐어요. 수령 확인은 [불라방] 탭 데스크 표에서 해요.</p>
          <p className="mt-2 text-slate-700">{early.map((a) => `${a.name} (${Number(a.pickup_date!.slice(5, 7))}/${Number(a.pickup_date!.slice(8, 10))} ${a.pickup_time ?? ""}${a.status === "shipped" ? " · 받음" : a.status === "pending" ? " · 미납" : ""})`).join(", ")}</p>
        </div>
      )}

      {/* 시간대(☀️ 오전 → 🌙 저녁 → 🕒 미정)로 크게 나누고, 그 안은 반 → 과정 순서 */}
      {([...SLOTS, null] as (TimeSlot | null)[]).map((slot) => {
        const inSlot = onsite.filter((a) => (a.slot ?? null) === slot);
        if (inSlot.length === 0) return null;
        const paid = inSlot.filter((a) => a.status !== "pending");
        return (
          <div key={slot ?? "none"} data-slot-part={slot ?? "none"} className={`space-y-4 ${tSel === "all" || tSel === (slot ?? "none") ? "" : off}`}>
            <div className={`rounded-3xl p-5 break-inside-avoid ${slot ? "bg-sky-soft" : "bg-amber-50"}`}>
              <h2 className={`flex items-center gap-2 font-jua text-3xl ${slot ? "text-sky-ink" : "text-amber-700"}`}><Icon name={slotIcon(slot)} size={32} />{slotTag(slot)} <span className="text-xl">({inSlot.length}명)</span></h2>
              <p className="mt-1 font-bold text-slate-700"><Icon name="book" size={18} className="mr-1" />{bookCount(paid).join(" · ") || "납부 완료 학생이 아직 없어요"}</p>
              <p className="text-xs text-slate-500">납부 완료 {paid.length}명 기준{inSlot.length > paid.length ? ` · 미납 ${inSlot.length - paid.length}명은 빼고 셌어요` : ""}</p>
            </div>
            {(Object.keys(COURSES) as CourseId[]).flatMap((co) =>
              TRACK_ORDER.map((t) => {
                const list = inSlot.filter((a) => a.course === co && a.track === t);
                if (list.length === 0) return null;
                return (
                  <section key={`${co}${t}`} className={`card break-inside-avoid ${coSel === "all" || coSel === co ? "" : off}`}>
                    <h3 className="font-jua text-xl text-sky-ink">
                      {COURSES[co].label} {TRACKS[t]} <span className="text-base text-slate-400">· {list.length}명</span>
                    </h3>
                    <Table apps={list} />
                  </section>
                );
              }),
            )}
          </div>
        );
      })}
      {onsite.length === 0 && <p className="card text-center text-slate-500">이번 기수 현장 신청자가 아직 없어요.</p>}

      {/* 불라방 학생(현장 수령 · 택배)은 [불라방] 탭으로 옮겼어요 (2026-11-26) */}
      <p className="card text-sm text-slate-600 print:hidden" data-slot-part="other">
        불라방 학생(현장 수령 · 택배)의 교재는{" "}
        <Link href="/admin/delivery" className="font-bold text-sky-deep underline">[불라방]</Link> 탭에서 봐요.
      </p>
    </div>
  );
}
