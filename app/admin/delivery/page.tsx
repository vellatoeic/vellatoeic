import { BOOKS, DESK, EARLY_PATH, SITE_URL, isDeskPickup, cohortLabel, klassLabel } from "@/lib/config";
import { listApplications, listYbmOrders, cleanupYbmProofs, cleanupYbmOrders, currentCohort, isPreview } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { phoneLabel } from "@/lib/csv";
import LoginForm from "../LoginForm";
import AdminTabs from "../AdminTabs";
import DeliveryList, { type Row } from "./DeliveryList";
import DeskList, { type DeskRow } from "./DeskList";
import { specialDay } from "@/lib/special";
import { classCohortNow } from "@/lib/classCohort";
import { bookCohorts } from "@/lib/signupMonthsServer";
import { inDefaultView, showYbmOrder } from "@/lib/deliveryView";
import { isActive } from "@/lib/access";
import { adminReviveYbm } from "@/app/actions";
import { regionLines, splitAddress } from "@/lib/address";
import { shiftMonth } from "@/lib/signupMonths";
import { DESK_HOURS_TEXT } from "@/lib/deskHours";
import CopyText from "../CopyText";

export const dynamic = "force-dynamic";
export const metadata = { title: "불라방 · vella_toeic", robots: { index: false } };


// [불라방] 탭 (2026-11-26, 예전 [택배 발송]): 불라방 학생을 현장 수령(데스크) · 택배 수령으로 나눠 봐요.
// 택배 쪽(학원 불라방 · YBM 인강 · 복사 · CSV · 발송 완료)은 예전 그대로, 현장 수령 표는 예전 [현장 명단] 아래 표를 옮겨 왔어요.
const PICKS = { all: "전체", desk: "현장 수령", ship: "택배" } as const;
type Pick = keyof typeof PICKS;
const EARLY_SMS = `[벨라토익] 첫 수업 날 등원이 어려운 현장 수강생은 교재를 미리 받을 수 있어요.
아래 주소에서 받을 날짜를 고르고 신청해 주세요. 교재비 입금이 확인되면 고른 날짜에 YBM 서면센터 ${DESK}에서 받아 가면 돼요. (${DESK_HOURS_TEXT})
${SITE_URL}${EARLY_PATH}
* 이미 교재 신청을 마쳤다면 같은 주소에서 로그인하고 날짜만 고르면 돼요.`;
const SOURCES = { all: "전체", academy: "학원 불라방", ybm: "YBM 인강" } as const;
type Source = keyof typeof SOURCES;

export default async function DeliveryPage({ searchParams }: { searchParams: Promise<{ from?: string; pick?: string; report?: string; m?: string; old?: string }> }) {
  if (!(await isAdmin())) return <LoginForm preview={isPreview} />;
  const { from: raw, pick: rawPick, report: rawReport, m: rawMonth, old: rawOld } = await searchParams;
  const from: Source = raw === "academy" || raw === "ybm" ? raw : "all";
  const pick: Pick = rawPick === "desk" || rawPick === "ship" ? rawPick : "all";
  const cohort = await currentCohort();
  // 모집 기수 + 지금 수업 중인 기수 (모집 기수를 바꿔도 이번 달 택배가 빠지지 않게)
  const classNow = await classCohortNow();
  const cohortList = await bookCohorts(cohort, classNow);
  const monthChips_ = [...new Set([shiftMonth(classNow, -1), ...cohortList])];
  // 여러 달이 섞이면 반 앞에 수강 월을 붙여요 (예: 1월 · 시작반 …)
  const klassOf = (a: (typeof allApps)[number]) => (cohortList.length > 1 && !monthChips_.includes(rawMonth ?? "") ? `${Number(a.cohort.slice(5, 7))}월 · ` : "") + klassLabel(a);
  await cleanupYbmProofs().catch(() => {});
  await cleanupYbmOrders().catch(() => {});
  const allApps = await listApplications();
  // 수강 월 칩 (2026-12-15 Vella: 달별로 조회): 지난달 + 모집·수업·신청받는 달. 고르지 않으면 가장 새로운 달 + 이전 달의 안 끝난 교재만 (lib/deliveryView.ts).
  const monthChips = [...new Set([shiftMonth(classNow, -1), ...cohortList])].sort();
  const month = monthChips.includes(rawMonth ?? "") ? rawMonth! : "";
  const inMonth = (a: { cohort: string; status: string }) => (month ? a.cohort === month : inDefaultView(a, cohortList));
  const old = rawOld === "1"; // 지난 인강 발송(60일)까지 보기
  const onlineAll = allApps.filter((a) => a.kind === "online" && isActive(a));
  // 첫날 못 와서 데스크에서 미리 받는 현장 학생도 데스크 표에 함께 (2026-12-28 Vella)
  const earlyOnsite = allApps.filter((a) => a.kind === "onsite" && isDeskPickup(a) && isActive(a) && inMonth(a));
  const online = onlineAll.filter((a) => inMonth(a));
  const keep: Record<string, string> = { ...(month ? { m: month } : {}), ...(old ? { old: "1" } : {}) };
  // 학원 전달용 택배 명단 (2026-11-26 Vella): 그 달 수업 신청(= 전달 중순 ~ 그 달 2주차 접수) 중 택배로 받은 학원 불라방 학생,
  // 납부 완료·발송 완료만(미납·취소·환불 빼요), 신청 순서대로 '1. 이름: 부산 사하구' (주소는 시·구까지)
  const reportMonths = [...new Set([shiftMonth(classNow, -1), ...cohortList])].sort();
  const report = reportMonths.includes(rawReport ?? "") ? rawReport! : classNow;
  const reportRows = allApps
    .filter((a) => a.cohort === report && a.kind === "online" && a.pickup === "delivery" && (a.status === "paid" || a.status === "shipped"))
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  const reportText = regionLines(reportRows.map((a) => ({ name: a.name, address: a.address })));
  const reportHref = (m: string) => `/admin/delivery?${new URLSearchParams({ ...keep, ...(pick === "ship" ? { pick } : {}), report: m }).toString()}#report`;
  // 현장 수령(데스크): 최신 접수순 (수령 희망 날짜는 표에 함께 보여요)
  const desk: DeskRow[] = [...online, ...earlyOnsite]
    .filter(isDeskPickup)
    .sort((a, b) => b.created_at.localeCompare(a.created_at)) // 최신 접수가 맨 위 (2026-12-30 Vella)
    .map((a) => ({ id: a.id, name: a.name, applied: specialDay(new Date(Date.parse(a.created_at) + 9 * 3600000).toISOString().slice(0, 10)), onsite: a.kind === "onsite", depositor: a.depositor, klass: klassOf(a), when: a.pickup_date ? `${specialDay(a.pickup_date)} ${a.pickup_time ?? ""}`.trim() : null, date: a.pickup_date ?? null, time: a.pickup_time ?? null, books: a.books.map((b) => BOOKS[b]).join(", "), status: a.status as DeskRow["status"], bringOld: a.continuing && a.course === "start" }));
  const academy: Row[] = online
    .filter((a) => a.pickup === "delivery")
    .map((a) => ({ id: a.id, name: a.name, klass: klassOf(a), phone: phoneLabel(a.phone), address: a.address ?? "", addr: splitAddress(a.address, a.address_detail), books: a.books.map((b) => BOOKS[b]).join(", "), status: a.status as Row["status"], at: a.created_at }));
  // YBM 인강 주문은 기수와 상관없이, 발송 전 주문과 최근 7일 안에 발송한 주문만 보여요 ([지난 인강 발송 보기]를 누르면 60일).
  const orders = await listYbmOrders();
  const oldYbm = orders.filter((o) => o.status !== "cancelled" && showYbmOrder(o, true) && !showYbmOrder(o, false)).length;
  const ybm: Row[] = orders
    .filter((o): o is typeof o & { status: "pending" | "paid" | "shipped" } => o.status !== "cancelled") // 취소된 주문은 아래 칸에서 따로
    .filter((o) => showYbmOrder(o, old))
    .map((o) => ({ id: `ybm:${o.id}`, name: o.name, klass: "YBM 인강", phone: phoneLabel(o.phone), address: o.address, addr: splitAddress(o.address, o.address_detail), books: `개념 zip${o.depositor !== o.name ? ` · 입금자 ${o.depositor}` : ""}`, status: o.status, proof: o.proof_path ? `/admin/delivery/proof/${o.id}` : undefined, ybm: true, at: o.created_at }));
  const all = [...academy, ...ybm];
  const cancelledYbm = orders.filter((o) => o.status === "cancelled" && o.cancel_reason === "admin");
  const delivery = (from === "academy" ? academy : from === "ybm" ? ybm : all)
    .sort((a, b) => b.at.localeCompare(a.at)); // 최신 신청이 맨 위
  const count = (status: string) => delivery.filter((a) => a.status === status).length;
  const total = { all: all.length, academy: academy.length, ybm: ybm.length };
  const deskCount = (status: DeskRow["status"]) => desk.filter((d) => d.status === status).length;
  const picks = { all: desk.length + all.length, desk: desk.length, ship: all.length };
  const pickHref = (k: Pick) => `/admin/delivery?${new URLSearchParams({ ...keep, ...(k === "all" ? {} : { pick: k }) }).toString()}`;
  const monthHref = (m: string) => `/admin/delivery?${new URLSearchParams({ ...(m ? { m } : {}), ...(old ? { old: "1" } : {}), ...(pick === "all" ? {} : { pick }), ...(from === "all" ? {} : { from }) }).toString()}`;
  const chipCls = (on: boolean) => `rounded-full px-3.5 py-1.5 text-sm font-bold ${on ? "bg-sky-deep text-white" : "bg-sky-soft text-sky-ink hover:bg-[#d9eefb]"}`;

  return (
    <div className="space-y-6 pt-8">
      <AdminTabs active="delivery" />
      <div>
        <p className="text-slate-500">{(month ? [month] : [cohortList.at(-1)!]).map((c) => cohortLabel(c)).join(" · ")} 수업 신청{month ? "" : " + 이전 달에 아직 안 끝난 교재"}</p>
        <h2 className="font-jua text-3xl text-sky-ink">불라방 교재 수령</h2>
        <p className="mt-1 text-sm text-slate-600">현장 수령 · 택배 수령으로 나눠 봐요. 현장 학생 교재는 [현장 명단]에 있고, 첫날 못 와서 미리 받는 현장 학생만 여기 데스크 표에 함께 나와요.</p>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-sm text-slate-500">수강 월</span>
          <a href={monthHref("")} aria-current={!month ? "page" : undefined} className={chipCls(!month)}>지금 처리할 교재 {onlineAll.filter((a) => inDefaultView(a, cohortList)).length}</a>
          {monthChips.map((m) => (
            <a key={m} href={monthHref(m)} aria-current={month === m ? "page" : undefined} className={chipCls(month === m)}>{Number(m.slice(5, 7))}월 {onlineAll.filter((a) => a.cohort === m).length}</a>
          ))}
        </div>
      </div>
      <nav className="flex flex-wrap gap-2" aria-label="수령 방법">
        {(Object.keys(PICKS) as Pick[]).map((k) => (
          <a key={k} href={pickHref(k)} aria-current={pick === k ? "page" : undefined}
            className={`rounded-full px-5 py-2.5 font-jua text-lg ${pick === k ? "bg-sky-deep text-white shadow" : "bg-white text-sky-ink ring-1 ring-sky-main"}`}>
            {PICKS[k]}{k === "desk" ? ` (${DESK})` : ""} {picks[k]}
          </a>
        ))}
      </nav>

      {pick !== "ship" && (
        <section className="card space-y-3 !p-4 sm:!p-6">
          <div>
            <h3 className="font-jua text-2xl text-sky-ink">현장 수령 · {DESK} <span className="text-base text-slate-400">· {desk.length}명</span></h3>
            <p className="text-sm text-slate-600">준비 {deskCount("paid")}명 · 미납 {deskCount("pending")}명 · 수령 완료 {deskCount("shipped")}명</p>
          </div>
          <details className="rounded-2xl bg-sky-soft px-4 py-3 text-sm">
            <summary className="cursor-pointer font-bold text-sky-ink">첫날 못 오는 현장 학생에게 보낼 문자</summary>
            <pre className="mt-2 whitespace-pre-wrap rounded-xl bg-white p-3 font-sans text-slate-700">{EARLY_SMS}</pre>
            <CopyText text={EARLY_SMS} label="문자 복사" className="btn mt-2 !py-2 !text-sm" />
            <a href="/admin/view-as?pick=1#apply" className="ml-3 text-sm font-bold text-sky-deep underline underline-offset-2">학생에게 보이는 화면 미리보기</a>
          </details>
          {desk.length > 0 ? <DeskList rows={desk} desk={DESK} /> : <p className="text-center text-slate-500">현장 수령 신청자가 아직 없어요.</p>}
        </section>
      )}

      {pick !== "desk" && (<>
      <div>
        <h3 className="font-jua text-2xl text-sky-ink">택배 수령 <span className="text-base text-slate-400">· {delivery.length}명</span></h3>
        <p className="mt-1 text-sm text-slate-600">
          전체 {delivery.length}명 · 발송 대기 {count("paid")}명 · 미납 {count("pending")}명 · 발송 완료 {count("shipped")}명
        </p>
      </div>
      <nav className="flex flex-wrap gap-2">
        {(Object.keys(SOURCES) as Source[]).map((k) => (
          <a key={k} href={`/admin/delivery?${new URLSearchParams({ ...keep, ...(pick === "ship" ? { pick } : {}), ...(k === "all" ? {} : { from: k }) }).toString()}`} aria-current={from === k ? "page" : undefined}
            className={`rounded-full border-2 px-4 py-2 text-sm font-bold ${from === k ? "border-sky-deep bg-sky-deep text-white" : "border-sky-main bg-white text-sky-ink"}`}>
            {SOURCES[k]} {total[k]}
          </a>
        ))}
        {(oldYbm > 0 && from !== "academy") && (
          <a href={`/admin/delivery?${new URLSearchParams({ ...(month ? { m: month } : {}), ...(pick === "ship" ? { pick } : {}), ...(from === "all" ? {} : { from }), ...(old ? {} : { old: "1" }) }).toString()}`} className="self-center text-sm font-bold text-sky-deep underline underline-offset-2">
            {old ? "지난 인강 발송 숨기기" : `지난 인강 발송 ${oldYbm}건 보기`}
          </a>
        )}
      </nav>
      <section className="card !p-4 sm:!p-6">
        {delivery.length > 0 ? (
          <DeliveryList rows={delivery} csv={`/admin/delivery/csv?${new URLSearchParams({ ...keep, ...(from === "all" ? {} : { from }) }).toString()}`} />
        ) : <p className="text-center text-slate-500">택배 신청자가 아직 없어요.</p>}
      </section>

      {/* 학원 전달용 택배 명단: 버튼 하나로 '1. 이름: 부산 사하구' 복사 → 학원 카톡에 바로 붙여 넣기 */}
      <section id="report" className="card scroll-mt-20 space-y-3 !p-4 sm:!p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-jua text-xl text-sky-ink">학원 전달용 택배 명단</h3>
            <p className="text-sm text-slate-600">{Number(report.slice(5, 7))}월 수업 신청(전달 중순 ~ {Number(report.slice(5, 7))}월 2주차 접수) 중 택배로 받은 학생 {reportRows.length}명 · 납부 완료·발송 완료만 · 주소는 시·구까지</p>
          </div>
          <CopyText text={reportText} label={`${reportRows.length}명 명단 복사`} className="btn !py-2 !text-sm" />
        </div>
        <nav className="flex flex-wrap gap-2" aria-label="수강 월">
          {reportMonths.map((m) => (
            <a key={m} href={reportHref(m)} aria-current={report === m ? "page" : undefined}
              className={`rounded-full px-4 py-1.5 text-sm font-bold ${report === m ? "bg-sky-deep text-white" : "bg-white text-sky-ink ring-1 ring-sky-main"}`}>
              {cohortLabel(m)}
            </a>
          ))}
        </nav>
        <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-2xl bg-sky-soft p-3 font-sans text-sm text-slate-700">{reportText || "이 달 택배로 받은 학생이 아직 없어요."}</pre>
      </section>

      {/* 관리자가 취소한 인강 주문 (30분 자동 취소는 보이지 않아요) */}
      {cancelledYbm.length > 0 && (
        <details className="card !p-4 text-sm">
          <summary className="font-jua cursor-pointer text-lg text-slate-500">취소한 인강 주문 {cancelledYbm.length}건</summary>
          <ul className="mt-2 divide-y divide-sky-soft">
            {cancelledYbm.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-2 py-2">
                <b className="text-sky-ink">{o.name}</b><span className="text-slate-500">{phoneLabel(o.phone)} · 입금자 {o.depositor}</span>
                <form action={adminReviveYbm} className="ml-auto"><input type="hidden" name="id" value={o.id} /><button className="btn-ghost !py-1.5 text-xs">되살리기 (입금 대기 · 30분 새로)</button></form>
              </li>
            ))}
          </ul>
        </details>
      )}
      </>)}
    </div>
  );
}
