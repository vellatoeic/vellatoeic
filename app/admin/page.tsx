import LoginModeCard from "./LoginModeCard";
import { fillStudentNumbers } from "@/lib/studentNumbers";
import { safe } from "@/lib/safe";
import { cohortLectureUntil } from "@/lib/viewWindowServer";
import { defaultExtend } from "@/lib/viewWindow";
import Icon from "@/components/Icon";
import { adminAlerts } from "@/lib/adminAlerts";
import { CHAT_ON_SITE, todayKST, BOOKS, COURSES, KINDS, TRACKS, TRACK_ORDER, slotTag, slotIcon, slotsFor, isVacation, TIME_SLOTS, bookStatusLabel, cohortLabel, roundOf, thisMonthKST, won, type BookId, type CourseId, type TimeSlot, missionTotal, isDeskPickup } from "@/lib/config";
import { listApplications, listOpenDepositEvents, listWaitingDepositEvents, listYbmOrders, listMissions, getSetting, currentCohort, getStudentProfiles, roundFor, isPreview, type Application, type Mission } from "@/lib/db";
import { missionCount } from "@/lib/mission";
import { summariesFor } from "@/lib/studentSummary";
import { movableCohorts } from "@/lib/cohortMove";
import { WATCH_RULES, type WatchSummary } from "@/lib/watchlist";
import Link from "next/link";
import { isAdmin } from "@/lib/auth";
import { giveExtend, removeExtend, adjustBooksAction, fixAltIssue, ignoreAltIssue, adminCancelApps, adminConfirmCancelledApps, adminReviveApps, changeCohort, bulkChangeCohort, markChatKicked, changeStatus, saveSettings, resetPin, changeClass, changeSlot, removeApplication, bulkChangeClass, bulkChangeSlot, bulkConfirmPayment, bulkMarkBooksDone, bulkRemove, resolveBookDepositEvent } from "@/app/actions";
import LoginForm from "./LoginForm";
import AdminTabs from "./AdminTabs";
import PromoBox from "./PromoBox";
import WatchBox from "./WatchBox";
import { parseWatch, watchItems, WATCH_KEY } from "@/lib/studentWatch";
import { parsePromo, PROMO_KEY } from "@/lib/promo";
import CloseOnSubmitForm from "./CloseOnSubmitForm";
import SelectAll from "./SelectAll";
import { autoCleanupAudios, carryAudios } from "@/lib/audio";
import { md, monthlyChecklist, targetCohort } from "@/lib/monthlyChecklist";
import { chatCodeKey, chatUrlKey } from "@/lib/preCourse";
import { shiftMonth } from "@/lib/signupMonths";
import { signupMonths } from "@/lib/signupMonthsServer";
import { visibleToAdmin } from "@/lib/cancellations";
import { reviewHolds } from "@/lib/deposits";
import { currentAltIssues } from "@/lib/altIssuesServer";
import { altFixResult } from "@/lib/altContinue";
import { classBookOptions } from "@/lib/manualLink";
import { fixRoundsOnce } from "@/lib/roundFixServer";
import ReceiptReviewBox from "./ReceiptReviewBox";
import ReceiptLog from "./ReceiptLog";
import TodayBoard from "./TodayBoard";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false } };

type Filters = { co: string; k: string; p: string; b: string; t: string; q: string; c: string; ra: string; mv: string; linked: string; r: string; ext: string };

const KIND_FILTERS = [["all", "전체"], ["onsite", "현장"], ["online", "불라방"]] as const;
const PAY_FILTERS = [["all", "전체"], ["pending", "미납"], ["paid", "납부 완료"], ["refunded", "환불"], ["cancelled", "취소"]] as const;
const isPaid = (a: Application) => a.status === "paid" || a.status === "shipped";
const SLOT_ORDER: (TimeSlot | null)[] = ["am", "af", "pm", null]; // 오후반은 방학 시간표 달(1~2월)에만 있어요
const BOOK_FILTERS = [["all", "전체"], ["todo", "수령·발송 대기"], ["done", "수령·발송 완료"]] as const;
// 수강증 자동 확인 (SQL 40): 확인 필요 = 선생님이 봐야 하는 신청, 확인됨 = 자동 확인·선생님 확인, 없음 = 수강증 없이 받은 예전 신청
const RECEIPT_FILTERS = [["all", "전체"], ["review", "확인 필요"], ["ok", "확인됨"], ["none", "수강증 없음"]] as const;
const receiptIs = (a: Application, v: string) =>
  v === "review" ? a.receipt_status === "review" || a.receipt_status === "retry" : v === "ok" ? a.receipt_status === "auto" || a.receipt_status === "approved" : v === "none" ? !a.receipt_status : true;
// 필터 칩 옆 인원수 (기수 안, 취소는 '취소' 칩에서만)
function chipCount(key: "k" | "p" | "b" | "r", v: string, all: Application[], withCancelled: Application[]) {
  if (v === "all") return all.length;
  if (key === "k") return all.filter((a) => a.kind === v).length;
  if (key === "p") return v === "cancelled" ? withCancelled.filter((a) => a.status === "cancelled").length : all.filter((a) => (v === "paid" ? isPaid(a) : a.status === v)).length;
  if (key === "b") return all.filter((a) => (v === "todo" ? bookTodo(a) : (a.kind === "online" || isDeskPickup(a)) && a.status === "shipped")).length;
  return all.filter((a) => receiptIs(a, v)).length;
}

const bookTodo = (a: Application) => (a.kind === "online" || isDeskPickup(a)) && a.status === "paid";

function Badge({ tone, children }: { tone: "amber" | "sky" | "slate" | "green"; children: React.ReactNode }) {
  const color = {
    amber: "bg-amber-100 text-amber-700",
    sky: "bg-sky-main/50 text-sky-ink",
    slate: "bg-slate-100 text-slate-600",
    green: "bg-emerald-100 text-emerald-700",
  }[tone];
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold ${color}`}>{children}</span>;
}

function Row({ a, watched, group, mission, fresh, sum, back, bookOptions }: { a: Application; watched?: boolean; group: string; mission?: Mission; fresh?: boolean; sum?: WatchSummary; back: string; bookOptions: BookId[] }) {
  const book = bookStatusLabel(a);
  return (
    <li className={`py-3 ${fresh ? "bg-red-50" : a.status === "pending" ? "bg-amber-50/60" : ""}`}>
      <div className="flex items-start gap-3 px-2">
        <input type="checkbox" form="bulk" name="ids" value={a.id} data-group={group} aria-label={`${a.name} 선택`} className="mt-1 h-5 w-5 shrink-0 accent-sky-deep" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Link href={`/admin/students/${a.id}`} className="font-bold text-sky-ink underline decoration-sky-main underline-offset-2">{a.name}</Link>
            {a.depositor !== a.name && <span className="text-sm text-slate-500">(입금자 {a.depositor})</span>}
            <Badge tone={a.kind === "onsite" ? "slate" : "sky"}>{KINDS[a.kind].short}{a.kind === "online" ? ` · ${a.pickup === "delivery" ? "택배" : "현장 수령"}` : isDeskPickup(a) ? " · 데스크 미리 수령" : ""}</Badge>
            <Badge tone={a.status === "pending" ? "amber" : a.status === "refunded" || a.status === "cancelled" ? "slate" : "green"}>{a.status === "pending" ? "미납" : a.status === "refunded" ? "환불" : a.status === "cancelled" ? "취소" : "납부 완료"}</Badge>
            {(a.kind === "online" || isDeskPickup(a)) && <Badge tone={a.status === "shipped" ? "green" : a.status === "paid" ? "amber" : "slate"}>교재 {book}</Badge>}
            {watched && <a href="#watch"><Badge tone="amber">따로 확인</Badge></a>}
            {a.continuing && <Badge tone="slate">이어듣기</Badge>}
            {a.view_extended_until && <Badge tone="amber">연장권 {md(a.view_extended_until)}까지</Badge>}
            {a.books_adjusted && <Badge tone="amber">교재 조정</Badge>}
            {(a.discount ?? 0) > 0 && <Badge tone="amber">후기 할인 {won(a.discount!)}</Badge>}
            {a.receipt_status === "retry" ? <Badge tone="amber">수강증 다시 요청함</Badge> : a.receipt_status === "review" ? <Badge tone="amber">수강증 확인 필요</Badge> : a.receipt_status ? <Badge tone="green">수강증 {a.receipt_status === "auto" ? "자동 확인" : "확인"}</Badge> : null}
            <Badge tone={missionCount(mission, a.cohort) === missionTotal(a.cohort) ? "green" : "slate"}>미션 {missionCount(mission, a.cohort)}/{missionTotal(a.cohort)}</Badge>
          </div>
          {sum && sum.past > 0 && (
            <p className="mt-1 text-xs">
              <span className="text-sky-deep">출석 {sum.attended}/{sum.past}</span>
              {" · "}<span className={sum.absent >= WATCH_RULES.absent || sum.streak >= WATCH_RULES.streak ? "font-bold text-red-500" : "text-slate-500"}>결석 {sum.absent}{sum.streak >= WATCH_RULES.streak ? ` (연속 ${sum.streak})` : ""}</span>
              {" · "}<span className={sum.hwMissing >= WATCH_RULES.homework ? "font-bold text-amber-600" : "text-slate-500"}>숙제 {sum.hwDue - sum.hwMissing}/{sum.hwDue}</span>
            </p>
          )}
          <p className="mt-1 text-xs text-slate-500">
            {won(a.amount)} · {a.books.map((b) => BOOKS[b]).join(", ")}
            {a.phone && ` · ${a.phone.replace(/(\d{3})(\d{3,4})(\d{4})/, "$1-$2-$3")}`}
            {a.address && ` · ${a.address}`}
            {a.pickup_date && ` · 데스크 수령 ${a.pickup_date.slice(5).replace("-", "/")} ${a.pickup_time ?? ""}`}
            {" · "}{new Date(a.created_at).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric" })} 신청
          </p>
          {mission?.intro_at && (
            <p className="mt-1 rounded-xl bg-sky-soft px-2.5 py-1.5 text-xs text-slate-600">
              <Icon name="clipboard" size={16} className="mr-1" />{mission.prev_score} → 목표 {mission.target_score} · 시험 {mission.exam_month}
              {mission.affiliation && ` · ${mission.affiliation}`}
              {mission.instagram && ` · ${mission.instagram}`}
              {mission.message && <span className="block text-sky-ink">“{mission.message}”</span>}
            {mission.heard_from && <span className="block text-slate-500">알게 된 경로: {mission.heard_from}</span>}
            </p>
          )}
        </div>
        <details className="shrink-0 text-right text-sm">
          <summary className="cursor-pointer list-none rounded-full bg-sky-soft px-3 py-1 font-bold text-sky-ink">관리</summary>
          <div className="mt-2 flex flex-col items-end gap-2">
            {a.status === "cancelled" && (
              <div className="flex flex-wrap justify-end gap-2">
                <CloseOnSubmitForm action={adminReviveApps}><input type="hidden" name="id" value={a.id} /><button className="btn-ghost !py-1.5 text-sm">되살리기 (입금 대기 · 30분 새로)</button></CloseOnSubmitForm>
                <CloseOnSubmitForm action={adminConfirmCancelledApps}><input type="hidden" name="id" value={a.id} /><button className="btn !px-4 !py-1.5 !text-sm">납부 확인</button></CloseOnSubmitForm>
              </div>
            )}
            {a.status === "pending" && (
              <CloseOnSubmitForm action={adminCancelApps}><input type="hidden" name="id" value={a.id} /><button className="rounded-xl bg-slate-100 px-3 py-1.5 text-sm font-bold text-slate-600">취소 처리 (미입금)</button></CloseOnSubmitForm>
            )}
            <CloseOnSubmitForm action={changeStatus} className="flex flex-wrap justify-end gap-2">
              <input type="hidden" name="id" value={a.id} />
              {a.status === "pending" && <button name="status" value="paid" className="btn !px-4 !py-1.5 !text-sm">납부 확인</button>}
              {a.status === "paid" && (a.kind === "online" || isDeskPickup(a)) && (
                <button name="status" value="shipped" className="btn !px-4 !py-1.5 !text-sm">{a.pickup === "delivery" ? "발송 완료" : "수령 완료"}</button>
              )}
              {isPaid(a) && (
                <button name="status" value={a.status === "shipped" ? "paid" : "pending"} className="btn-ghost !py-1.5 text-sm">
                  {a.status === "shipped" ? "교재 상태 되돌리기" : "미납으로 되돌리기"}
                </button>
              )}
              {a.status === "refunded" && <button name="status" value="paid" className="btn-ghost !py-1.5 text-sm">환불 취소 (납부 완료로)</button>}
            </CloseOnSubmitForm>
            {a.status !== "refunded" && a.status !== "cancelled" && (
              <details className="text-sm">
                <summary className="cursor-pointer text-amber-600">환불 처리</summary>
                <CloseOnSubmitForm action={changeStatus} className="mt-1">
                  <input type="hidden" name="id" value={a.id} />
                  <button name="status" value="refunded" className="rounded-xl bg-amber-50 px-3 py-1.5 font-bold text-amber-700">환불로 바꾸기 (강의실 로그인이 막혀요 · 출석·납부 기록은 남아요)</button>
                </CloseOnSubmitForm>
              </details>
            )}
            <CloseOnSubmitForm action={changeSlot} className="flex items-center gap-2">
              <input type="hidden" name="id" value={a.id} />
              <select name="slot" defaultValue={a.slot ?? ""} required className="input !w-32 !py-1.5 text-sm">
                {!a.slot && <option value="" disabled>시간 선택</option>}
                {[...new Set([...slotsFor(a.cohort, a), ...(a.slot ? [a.slot] : [])])].map((sl) => <option key={sl} value={sl}>{TIME_SLOTS[sl]}</option>)}
              </select>
              <button className="btn-ghost !py-1.5 text-sm">시간 저장</button>
            </CloseOnSubmitForm>
            <details className="text-sm">
              <summary className="cursor-pointer text-slate-500">교재 직접 수정</summary>
              <CloseOnSubmitForm action={adjustBooksAction} className="mt-2 space-y-2 rounded-xl bg-sky-soft p-3 text-left">
                <input type="hidden" name="id" value={a.id} />
                <div className="flex flex-wrap gap-3">
                  {bookOptions.map((b) => (
                    <label key={b} className="flex items-center gap-1.5"><input type="checkbox" name="book" value={b} defaultChecked={a.books.includes(b)} className="h-4 w-4 accent-sky-deep" />{BOOKS[b]}</label>
                  ))}
                </div>
                <p className="text-xs text-slate-500">고른 교재로 금액을 다시 계산해요{a.pickup === "delivery" ? " (택배비 포함)" : ""}. 저장하면 &apos;교재 조정&apos; 표시가 붙고 회차·반 변경 때 교재가 자동으로 안 바뀌어요.</p>
                <button className="btn !py-1.5 !text-sm">교재 저장</button>
              </CloseOnSubmitForm>
            </details>
            <details className="text-sm">
              <summary className="cursor-pointer text-slate-500">기수 변경</summary>
              <CloseOnSubmitForm action={changeCohort} className="mt-2 flex gap-2">
                <input type="hidden" name="id" value={a.id} />
                <input type="hidden" name="back" value={back} />
                <select name="cohort" className="input !w-40 !py-2">
                  {movableCohorts(thisMonthKST()).filter((x) => x !== a.cohort).map((x) => <option key={x} value={x}>{cohortLabel(x)}</option>)}
                </select>
                <label className="flex items-center gap-1 whitespace-nowrap text-xs text-slate-500"><input type="checkbox" name="force" value="1" className="h-4 w-4" />같은 이름이 있어도 옮기기</label>
                <button className="btn-ghost whitespace-nowrap !py-2">옮기기</button>
              </CloseOnSubmitForm>
            </details>
            <details className="text-sm">
              <summary className="cursor-pointer text-slate-500">반 변경</summary>
              <CloseOnSubmitForm action={changeClass} className="mt-2 flex gap-2">
                <input type="hidden" name="id" value={a.id} />
                <select name="class" defaultValue={`${a.course}:${a.track}`} className="input !w-56 !py-2">
                  {a.track === "alt" && (
                    <option value={`${a.course}:alt`}>
                      {COURSES[a.course].label} {TRACKS.alt}
                    </option>
                  )}
                  {(Object.keys(COURSES) as CourseId[]).flatMap((co) =>
                    COURSES[co].tracks.map((t) => (
                      <option key={co + t} value={`${co}:${t}`}>
                        {COURSES[co].label} {TRACKS[t]}
                      </option>
                    )),
                  )}
                </select>
                <button className="btn-ghost !py-2">저장</button>
              </CloseOnSubmitForm>
            </details>
            <details className="text-sm">
              <summary className="cursor-pointer text-slate-500">비밀번호 변경</summary>
              <CloseOnSubmitForm action={resetPin} className="mt-2 flex gap-2">
                <input type="hidden" name="id" value={a.id} />
                <input name="pin" placeholder="새 4자리" inputMode="numeric" maxLength={4} className="input !w-28 !py-2" />
                <button className="btn-ghost !py-2">저장</button>
              </CloseOnSubmitForm>
            </details>
            <details className="text-sm">
              <summary className="cursor-pointer text-red-400">삭제</summary>
              <CloseOnSubmitForm action={removeApplication} className="mt-2">
                <input type="hidden" name="id" value={a.id} />
                <button className="rounded-xl bg-red-50 px-3 py-2 font-bold text-red-600">정말 삭제 (되돌릴 수 없어요)</button>
              </CloseOnSubmitForm>
            </details>
          </div>
        </details>
      </div>
    </li>
  );
}

export default async function Admin({ searchParams }: { searchParams: Promise<Partial<Filters>> }) {
  if (!(await isAdmin())) return <LoginForm preview={isPreview} />;
  await carryAudios().catch(() => 0); // 같은 교재 달의 LC 음원 자동 이어짐
  await autoCleanupAudios().catch(() => 0); // 기간이 끝나고 7일 지난 LC 음원 자동 정리

  const now = await currentCohort();
  const { co = "all", k = "all", p = "all", b = "all", t = "all", q = "", c = now, ra = "", mv = "", linked = "", r = "all", ext = "" } = await searchParams;
  const lectureEnd = await safe("admin.lectureEnd", () => cohortLectureUntil(c), todayKST()); // 이 달 종강일 (연장권 기본 날짜 계산)
  // 30분 자동 취소(timeout)는 관리 화면 어디에도 안 보여요. 관리자 취소(admin)는 '취소' 필터에서만.
  const everything = (await listApplications()).filter(visibleToAdmin);
  // 단톡방은 달마다 새로 열어요: 준비할 달(이번 달 개강 전이면 이번 달, 아니면 다음 달)과 그 앞달 두 칸
  const chatPrep = await targetCohort();
  const chatMonths = [shiftMonth(chatPrep, -1), chatPrep];
  const chatRooms = await Promise.all(chatMonths.map(async (m) => ({ month: m, url: await getSetting(chatUrlKey(m)), code: await getSetting(chatCodeKey(m)) })));
  const [account, cafeHomeworkUrl, cafeUrl, blogUrl, studyBoardUrl, rawCohort, kakaoChannel, receiptMenu] = await Promise.all([
    getSetting("bank_account"),
    getSetting("cafe_homework_url"),
    getSetting("cafe_url"),
    getSetting("blog_url"),
    getSetting("study_board_url"),
    getSetting("current_cohort"),
    getSetting("kakao_channel_url"),
    getSetting("receipt_menu"),
  ]);
  const round = await roundFor(now);
  // 교재 회차 (이번 달·다음 달): 저장된 값과 자동 값(roundOf)
  const thisMonth = thisMonthKST();
  // 한 번만: 예전 회차 덮어쓰기로 틀린 이번 달·다음 달 신청 교재를 자동 회차로 바로잡아요 (결과는 이번 한 번만 보여줘요)
  const roundFix = await fixRoundsOnce();
  // 모의고사 개인번호: 이번 모집 기수부터 번호가 비어 있는 학생에게 채워요 (SQL 43, lib/studentNumbers.ts)
  await safe("fillStudentNumbers", () => fillStudentNumbers(now), 0);
  const checklist = await monthlyChecklist();
  const alerts = await adminAlerts();
  // 이번 모집 기수에서 아직 입금 확인이 안 된 학생 (수업 전에 확인해야 라이브·강의가 열려요)
  const waiting = everything.filter((a) => a.cohort >= now && a.status === "pending").sort((a, b) => b.created_at.localeCompare(a.created_at));
  // 자동으로 확정하지 못한 교재비 입금 문자 (같은 입금자명이 여러 명이거나 금액이 다를 때)
  const ybmPending = (await listYbmOrders()).filter((o) => o.status === "pending");
  const waitingDeposits = await listWaitingDepositEvents(60); // 신청서보다 먼저 온 교재비 입금
  const holds = await reviewHolds();
  // 격일반 확인 필요 (이번 달·다음 달): 요일·이어듣기 검사, 고쳤을 때 교재·금액
  const altList = await Promise.all((await currentAltIssues()).map(async (issue) => ({ issue, fix: altFixResult(issue.app, issue, await roundFor(issue.app.cohort)) }))); // '확인 필요' 입금의 후보 학생
  const bookChecks = (await listOpenDepositEvents()).filter((e) => e.target === "book");
  const pendingAll = everything.filter((a) => a.status === "pending");
  // 수강 시간이 아직 비어 있는 학생 (예전 신청). 오전/저녁을 정해 주세요.
  const unslotted = everything.filter((a) => a.cohort === now && !a.slot && a.status !== "refunded").sort((a, b) => b.created_at.localeCompare(a.created_at));
  const cohorts = [...new Set([now, ...everything.map((a) => a.cohort)])].sort().reverse();
  const withCancelled = c === "all" ? everything : everything.filter((a) => a.cohort === c);
  const all = withCancelled.filter((a) => a.status !== "cancelled"); // 숫자 카드는 취소 제외

  // 수강 시간 탭(t)을 빼고 거른 목록: 탭의 오전반·저녁반 인원수
  const beforeSlot = withCancelled.filter((a) => {
    if (p === "cancelled" ? a.status !== "cancelled" : a.status === "cancelled") return false;
    if (k !== "all" && a.kind !== k) return false;
    if (p === "pending" && a.status !== "pending") return false;
    if (p === "paid" && !isPaid(a)) return false;
    if (p === "refunded" && a.status !== "refunded") return false;
    if (b === "todo" && !bookTodo(a)) return false;
    if (b === "done" && !((a.kind === "online" || isDeskPickup(a)) && a.status === "shipped")) return false;
    if (r !== "all" && !receiptIs(a, r)) return false;
    if (q && !`${a.name} ${a.depositor} ${a.phone ?? ""}`.includes(q)) return false;
    return true;
  });
  // 반 탭 (2026-12-16 Vella: 신청 관리도 탭으로 — 시간대 탭 아래에서 반을 골라 한 묶음씩)
  const bySlot = t === "all" ? beforeSlot : beforeSlot.filter((a) => a.slot === t);
  const list = co === "all" ? bySlot : bySlot.filter((a) => a.course === co);
  const courseTabs = (Object.keys(COURSES) as CourseId[]).filter((x) => bySlot.some((a) => a.course === x));
  // 시간대 탭: 오후반은 방학 시간표 달이거나 오후반 학생이 있을 때만 보여요
  const slotTabs = ([["am", "오전반"], ["af", "오후반"], ["pm", "저녁반"], ["all", "전체"]] as const).filter(([v]) => v !== "af" || isVacation(c) || beforeSlot.some((a) => a.slot === "af"));

  const count = (fn: (a: Application) => boolean) => all.filter(fn).length;
  const missions = new Map((await listMissions(list.map((a) => a.id))).map((m) => [m.app_id, m]));
  const sums = await summariesFor(list);
  const listRounds = new Map(await Promise.all([...new Set(list.map((a) => a.cohort))].map(async (co) => [co, await roundFor(co)] as const)));
  const link = (patch: Partial<Filters>) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries({ c, co, k, p, b, t, q, r, ...patch })) {
      if (value && (value !== "all" || key === "c")) params.set(key, value);
    }
    return `/admin?${params}`;
  };

  // 따로 확인할 학생 (맨 위): 적어 둔 학생 + 후기 이벤트 할인 + 특이사항이 있는 신청 학생
  const noteMonths = (await signupMonths()).map((m) => m.cohort);
  const noteNos = [...new Set(everything.filter((a) => noteMonths.includes(a.cohort)).map((a) => a.student_no).filter((x): x is string => !!x))];
  const notes = new Map((await getStudentProfiles(noteNos)).filter((x) => x.admin_note).map((x) => [x.student_no, x.admin_note!]));
  const watch = watchItems({ list: parseWatch(await getSetting(WATCH_KEY)), promo: parsePromo(await getSetting(PROMO_KEY)), notes, apps: everything, month: todayKST().slice(0, 7), noteMonths });
  const watchIds = new Set(watch.map((x) => x.app?.id));

  // 시간대(☀️ 오전 → 🌙 저녁 → 🕒 미정) → 반 → 과정 순서로 묶어요. 각 묶음 안은 최신 신청이 위.
  const slotSections = SLOT_ORDER.map((slot) => {
    const sk = slot ?? "none";
    const groups = (Object.keys(COURSES) as CourseId[]).flatMap((co) =>
      TRACK_ORDER.map((tr) => {
        const items = list
          .filter((a) => a.course === co && a.track === tr && (a.slot ?? null) === slot)
          .sort((x, y) => Number(watchIds.has(y.id)) - Number(watchIds.has(x.id)) || y.created_at.localeCompare(x.created_at)); // 따로 확인할 학생 먼저
        return { key: `${sk}-${co}-${tr}`, title: `${COURSES[co].label} ${TRACKS[tr]}`, items };
      }),
    ).filter((g) => g.items.length > 0);
    return { slot, sk, groups, total: groups.reduce((n, g) => n + g.items.length, 0) };
  }).filter((x) => x.total > 0);

  // 지금 처리할 일 (0건인 항목은 안 보여요) · 이번 달 준비에서 남은 일
  const receiptTodo = alerts.receipts;
  const todoChips = [
    { href: "#pay", label: "입금 대기", n: waiting.length },
    { href: "#receipts", label: "수강증 확인", n: receiptTodo },
    { href: "#sms", label: "입금 문자 확인", n: bookChecks.length },
    { href: "#early", label: "신청서 없는 입금", n: waitingDeposits.length },
    { href: "#alt", label: "격일반 확인", n: altList.length },
    { href: "#slot", label: "수강 시간 미정", n: unslotted.length },
  ].filter((x) => x.n > 0);
  const checkTodo = checklist.items.filter((it) => it.state === "todo").length;
  const chip = (on: boolean) => `rounded-full px-3 py-1.5 text-sm font-bold ${on ? "bg-sky-deep text-white" : "bg-white text-sky-ink"}`;

  return (
    <div className="space-y-6 pt-8">
      <AdminTabs active="apps" home more={todoChips.filter((x) => ["#early", "#alt", "#slot"].includes(x.href))} />
      <WatchBox items={watch} cohort={noteMonths.at(-1) ?? now} />
      <TodayBoard />
      {/* 이 화면 안 바로가기: 작은 글자 링크 (칩을 줄였어요, 2026-11-30) */}
      <nav aria-label="이 화면에서 바로 가기" className="flex flex-wrap gap-x-4 gap-y-1 px-1 text-sm text-slate-500">
        <a href="#list" className="underline-offset-4 hover:text-sky-deep hover:underline">신청 목록</a>
        <a href="#recent" className="underline-offset-4 hover:text-sky-deep hover:underline">최근 신청</a>
        <a href="#month" className="underline-offset-4 hover:text-sky-deep hover:underline">이번 달 준비{checkTodo > 0 ? ` · 남은 일 ${checkTodo}` : ""}</a>
        <a href="#receipt-log" className="underline-offset-4 hover:text-sky-deep hover:underline">수강증 읽기 기록</a>
        <a href="#setup" className="underline-offset-4 hover:text-sky-deep hover:underline">설정</a>
      </nav>
      {/* ── 화면 순서 (2026-11-29 Vella: 혼자 운영, 한눈에): ① 지금 처리할 일 ② 이번 달 준비 ③ 신청 목록 ④ 설정(맨 아래) ── */}
      {linked && <p className="card !bg-emerald-50 text-center font-bold text-emerald-700"><Icon name="card" size={20} className="mr-1" />입금을 학생 신청에 연결하고 납부 확인했어요</p>}
      {roundFix && (
        <div className="space-y-1 rounded-3xl bg-white p-4 shadow-sm text-sm">
          <p className="font-jua text-lg text-sky-ink"><Icon name="book" size={22} className="mr-1" />교재 회차 바로잡음 {roundFix.count}건 (홀수달 1회차·짝수달 2회차로 자동)</p>
          {roundFix.diffs && <p className="font-bold text-amber-700"><Icon name="coins" size={20} className="mr-1" />납부 완료라 금액은 그대로, 차이: {roundFix.diffs}</p>}
        </div>
      )}
      {ext && <p className="rounded-3xl bg-[#fff8dc] p-4 text-sm font-bold text-[#7a5a00]"><Icon name="book" size={20} className="mr-1" />{ext}</p>}
      {mv && (() => {
        const [target, n, changed, errors] = mv.split("|");
        return (
          <div className="space-y-1 rounded-3xl bg-white p-4 shadow-sm text-sm">
            {Number(n) > 0 && <p className="font-jua text-lg text-sky-ink"><Icon name="repeat" size={22} className="mr-1" />{cohortLabel(target)}(으)로 {n}명 옮겼어요 · 교재를 새 기수 회차로 다시 계산했어요</p>}
            {changed && <p className="font-bold text-amber-700"><Icon name="coins" size={20} className="mr-1" />금액 변경됨: {changed}</p>}
            {errors && <p className="font-bold text-red-600"><Icon name="alert" size={20} className="mr-1" />옮기지 못함: {errors}</p>}
          </div>
        );
      })()}

      {waiting.length > 0 && (
        <CloseOnSubmitForm id="pay" action={bulkConfirmPayment} className="block scroll-mt-24 rounded-3xl bg-amber-50 p-5 shadow-sm">
          <p className="flex items-center gap-1.5 font-jua text-2xl text-amber-700"><Icon name="alert" size={30} />수업 전 입금 대기 {waiting.length}명</p>
          <p className="mt-1 text-sm text-slate-600">입금 문자 자동 확인이 켜져 있으면 입금자명·금액이 맞는 학생은 자동으로 납부 확인돼요. 남은 학생은 통장과 맞춰 보고 체크한 뒤 [납부 확인]을 눌러 주세요.</p>
          <label className="mt-3 flex items-center gap-2 text-sm font-bold text-sky-ink"><SelectAll group="pending-alert" /> {waiting.length}명 전체 선택</label>
          <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
            {waiting.map((a) => (
              <li key={a.id}>
                <label className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm">
                  <input type="checkbox" name="ids" value={a.id} data-group="pending-alert" className="h-4 w-4 accent-sky-deep" />
                  <b className="text-sky-ink">{a.name}</b>
                  {a.depositor !== a.name && <span className="text-slate-500">(입금자 {a.depositor})</span>}
                  <span className="ml-auto text-slate-600">{won(a.amount)}</span>
                </label>
              </li>
            ))}
          </ul>
          <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto]">
            <button className="btn w-full !py-3 !text-base">체크한 학생 납부 확인</button>
            <button formAction={adminCancelApps} className="rounded-2xl bg-white px-4 py-3 text-sm font-bold text-slate-600 ring-1 ring-slate-300">체크한 학생 취소 처리 (미입금)</button>
          </div>
        </CloseOnSubmitForm>
      )}

      {altList.length > 0 && (
        <section id="alt" className="rounded-3xl bg-amber-50 p-5 shadow-sm">
          <p className="flex items-center gap-1.5 font-jua text-xl text-amber-700"><Icon name="alert" size={26} />격일반 확인 필요 {altList.length}건</p>
          <p className="mt-1 text-sm text-slate-600">이번 달·다음 달 격일반 신청을 지난달 기록(같은 이름·반·격일반·납부 완료)과 비교했어요. 관리 화면에서는 비밀번호를 비교할 수 없어 같은 이름으로 찾아요 — 동명이인이면 [무시]를 눌러 주세요.</p>
          <ul className="mt-3 space-y-2">
            {altList.map(({ issue, fix }) => (
              <li key={`${issue.app.id}${issue.kind}`} className="flex flex-wrap items-center gap-2 rounded-xl bg-white p-3 text-sm">
                <a href={`/admin/students/${issue.app.id}`} className="font-bold text-sky-ink underline decoration-sky-main underline-offset-2">{issue.app.name}</a>
                <span className="text-slate-500">{cohortLabel(issue.app.cohort)} · {COURSES[issue.app.course].label} {TRACKS[issue.app.track]}{issue.app.continuing ? " · 이어듣기" : ""} · {issue.app.status === "pending" ? "미납" : "납부 완료"}</span>
                <b className="text-amber-700">{issue.text}</b>
                {fix.diff !== 0 && (
                  <span className="text-xs text-slate-500">
                    {fix.keepAmount ? `고쳐도 금액은 그대로 (${won(issue.app.amount)}) · 차이 ${fix.diff > 0 ? "+" : ""}${won(fix.diff)}` : `교재비 ${won(issue.app.amount)} → ${won(fix.amount)}`}
                  </span>
                )}
                <span className="ml-auto flex gap-2">
                  <CloseOnSubmitForm action={fixAltIssue}><input type="hidden" name="id" value={issue.app.id} /><input type="hidden" name="kind" value={issue.kind} /><button className="btn !px-3 !py-1.5 !text-xs">바로 고치기</button></CloseOnSubmitForm>
                  <CloseOnSubmitForm action={ignoreAltIssue}><input type="hidden" name="id" value={issue.app.id} /><button className="rounded-full bg-slate-100 px-3 py-1.5 text-xs text-slate-500">동명이인 · 무시</button></CloseOnSubmitForm>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ReceiptReviewBox apps={everything} part="review" />

      {waitingDeposits.length > 0 && (
        <section id="early" className="scroll-mt-24 rounded-3xl bg-amber-50 p-5 shadow-sm">
          <p className="flex items-center gap-1.5 font-jua text-xl text-amber-700"><Icon name="mail" size={26} />신청서 없는 입금 {waitingDeposits.length}건</p>
          <p className="mt-1 text-sm text-slate-600">교재비로 보이는 입금이 먼저 왔어요. 14일 안에 입금자명·금액이 같은 신청서(또는 인강 주문)가 들어오면 자동으로 납부 확인되고 여기서 빠져요.</p>
          <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
            {waitingDeposits.map((e) => (
              <li key={e.id} className="flex items-center gap-2 rounded-xl bg-white p-2.5 text-sm">
                <b className="text-sky-ink">{e.name}</b> · {won(e.amount)}
                <span className="text-xs text-slate-400">{new Date(e.received_at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
                <a href={`/admin/deposit/${e.id}`} className="ml-auto rounded-full bg-sky-deep px-3 py-1 text-xs font-bold text-white">학생 연결</a>
                <CloseOnSubmitForm action={resolveBookDepositEvent}>
                  <input type="hidden" name="event_id" value={e.id} />
                  <input type="hidden" name="application_id" value="" />
                  <button className="text-xs text-slate-400 underline">관계없는 입금 (지우기)</button>
                </CloseOnSubmitForm>
              </li>
            ))}
          </ul>
        </section>
      )}

      {bookChecks.length > 0 && (
        <section id="sms" className="scroll-mt-24 rounded-3xl bg-red-50 p-5 shadow-sm">
          <p className="flex items-center gap-1.5 font-jua text-xl text-red-600"><Icon name="siren" size={26} />교재비 입금 문자 확인 필요 {bookChecks.length}건</p>
          <p className="mt-1 text-sm text-slate-600">입금자명이 같은 학생이 여러 명이거나 금액이 달라서 자동으로 확정하지 못했어요. 맞는 학생을 골라 [처리]하거나, 관계없으면 무시해 주세요.</p>
          <ul className="mt-3 space-y-2">
            {bookChecks.map((e) => (
              <li key={e.id} className="rounded-2xl bg-white p-3 text-sm">
                <p><b className="text-sky-ink">{e.name}</b> · {won(e.amount)} · {new Date(e.received_at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}</p>
                {/* 후보 학생 (입금자명·금액이 같은 입금 대기). 확인 필요인 동안은 30분 자동 취소에서 빠져요. */}
                {(holds.byEvent.get(e.id) ?? []).length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-slate-500">후보:</span>
                    {(holds.byEvent.get(e.id) ?? []).map((c) => (
                      <CloseOnSubmitForm key={c.id} action={resolveBookDepositEvent} className="inline">
                        <input type="hidden" name="event_id" value={e.id} />
                        <input type="hidden" name="application_id" value={c.kind === "ybm" ? `ybm:${c.id}` : c.id} />
                        <button className="rounded-full bg-sky-deep px-3 py-1 text-xs font-bold text-white">{c.name} · {c.label} → 납부 확인</button>
                      </CloseOnSubmitForm>
                    ))}
                  </div>
                )}
                <CloseOnSubmitForm action={resolveBookDepositEvent} className="mt-2 flex flex-wrap gap-2">
                  <input type="hidden" name="event_id" value={e.id} />
                  <select name="application_id" className="input !w-auto min-w-0 flex-1 !py-2">
                    <option value="">관계없는 입금 (무시)</option>
                    {[...pendingAll]
                      .sort((x, y) => Number(y.depositor === e.name) - Number(x.depositor === e.name))
                      .map((a) => <option key={a.id} value={a.id}>{a.depositor}{a.depositor !== a.name ? ` (${a.name})` : ""} · {won(a.amount)} · {COURSES[a.course].label} {TRACKS[a.track]}</option>)}
                    {[...ybmPending]
                      .sort((x, y) => Number(y.depositor === e.name) - Number(x.depositor === e.name))
                      .map((o) => <option key={o.id} value={`ybm:${o.id}`}>{o.depositor}{o.depositor !== o.name ? ` (${o.name})` : ""} · {won(o.amount)} · YBM 인강 교재</option>)}
                  </select>
                  <button className="btn !py-2 !text-sm">처리</button>
                  <a href={`/admin/deposit/${e.id}`} className="btn-ghost !py-2 text-sm">학생 연결 (취소된 신청·검색)</a>
                </CloseOnSubmitForm>
              </li>
            ))}
          </ul>
        </section>
      )}

      {unslotted.length > 0 && (
        <CloseOnSubmitForm id="slot" action={bulkChangeSlot} className="block scroll-mt-24 rounded-3xl bg-white p-5 shadow-sm">
          <p className="flex items-center gap-1.5 font-jua text-xl text-sky-ink"><Icon name="clock" size={26} />수강 시간을 정해야 하는 학생 {unslotted.length}명</p>
          <p className="mt-1 text-sm text-slate-600">예전에 신청해서 수강 시간이 비어 있어요. 체크한 뒤 시간대를 눌러 주세요.</p>
          <label className="mt-3 flex items-center gap-2 text-sm font-bold text-sky-ink"><SelectAll group="unslotted" /> {unslotted.length}명 전체 선택</label>
          <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
            {unslotted.map((a) => (
              <li key={a.id}>
                <label className="flex items-center gap-2 rounded-xl bg-sky-soft px-3 py-2 text-sm">
                  <input type="checkbox" name="ids" value={a.id} data-group="unslotted" className="h-4 w-4 accent-sky-deep" />
                  <b className="text-sky-ink">{a.name}</b>
                  <span className="text-slate-500">{KINDS[a.kind].short} · {COURSES[a.course].label} {TRACKS[a.track]}</span>
                </label>
              </li>
            ))}
          </ul>
          <div className={`mt-3 grid gap-2 ${isVacation(now) ? "grid-cols-3" : "grid-cols-2"}`}>
            <button name="slot" value="am" className="btn gap-1 !py-2.5 !text-base"><Icon name="sun" size={20} />오전반으로</button>
            {isVacation(now) && <button name="slot" value="af" className="btn gap-1 !py-2.5 !text-base"><Icon name="noon" size={20} />오후반으로</button>}
            <button name="slot" value="pm" className="btn gap-1 !py-2.5 !text-base"><Icon name="moon" size={20} />저녁반으로</button>
          </div>
        </CloseOnSubmitForm>
      )}


      <details id="month" className="card !p-4" open={checkTodo > 0}>
        <summary className="flex cursor-pointer flex-wrap items-center gap-1 font-jua text-lg text-sky-ink"><Icon name="calendar" size={26} />이번 달 할 일 <span className="text-sm text-slate-500">· {cohortLabel(checklist.cohort)} 개강 {md(checklist.first)} 준비</span> <span className={`ml-2 rounded-full px-2.5 py-0.5 font-body text-xs font-bold ${checkTodo > 0 ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"}`}>{checkTodo > 0 ? `남은 일 ${checkTodo}개` : "모두 완료"}</span></summary>
        <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
          {checklist.items.map((it) => (
            <li key={it.key} className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-xl px-3 py-2 text-sm ${it.state === "todo" ? "bg-amber-50" : it.state === "done" ? "bg-emerald-50/60" : "bg-slate-50 text-slate-400"}`}>
              {it.state === "later" ? <span>○</span> : <Icon name={it.state === "done" ? "check" : "alert"} size={18} />}
              <b className={it.state === "later" ? "font-normal" : "text-sky-ink"}>{it.title}</b>
              {it.state === "later" && it.from && <span className="text-xs">{md(it.from)}부터</span>}
              {it.state !== "later" && it.detail && <span className="text-xs text-slate-500">{it.detail}</span>}
              {it.warn && it.state !== "done" && <span className="w-full text-xs font-bold text-red-600">{it.warn}</span>}
              <span className="ml-auto flex items-center gap-2">
                {it.state === "todo" && it.action === "kick" && (
                  <form action={markChatKicked}><button className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-sky-deep">내보냈어요 ✓</button></form>
                )}
                {it.state === "todo" && it.href && <a href={it.href} className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-sky-deep">바로가기 →</a>}
              </span>
            </li>
          ))}
        </ul>
      </details>

      {/* ── 최근 신청: 수강·YBM 인강 주문을 한 목록에 최신순으로 (특강은 [특강 관리]에서) ── */}
      <details id="recent" className="group/recent card scroll-mt-24 !p-4">
        <summary className="font-jua cursor-pointer text-lg text-sky-ink">
          <Icon name="new" size={22} className="mr-1" />최근 신청 <span className="text-sm text-slate-500">· {cohortLabel(now)}부터 · 수강·인강 주문 최신순 (특강은 [특강 관리]에서)</span>
          {alerts.fresh.length > 0 && <span className="ml-2 rounded-full bg-red-500 px-2 py-0.5 text-sm text-white">새 신청 {alerts.fresh.length}</span>}
          <span className="float-right rounded-full bg-sky-soft px-3 py-1 font-body text-xs font-bold text-sky-ink"><span className="group-open/recent:hidden">펼치기</span><span className="hidden group-open/recent:inline">접기</span></span>
        </summary>
        <ul className="mt-2 divide-y divide-sky-soft text-sm">
          {alerts.recent.slice(0, ra ? 300 : 30).map((x) => (
            <li key={`${x.type}${x.id}`} className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 py-2 ${x.at > alerts.since ? "bg-red-50" : ""}`}>
              <span className="w-24 shrink-0 text-xs text-slate-400">{new Date(x.at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
              <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${x.type === "수강" ? "bg-sky-soft text-sky-ink" : "bg-amber-100 text-amber-700"}`}>{x.type}</span>
              <a href={x.href} className="font-bold text-sky-ink underline decoration-sky-main underline-offset-2">{x.name}</a>
              <span className="text-slate-500">{x.detail}</span>
              {x.warn && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-700">{x.warn}</span>}
            </li>
          ))}
        </ul>
        {!ra && alerts.recent.length > 30 && <a href={`${link({ ra: "1" })}#recent`} className="mt-2 block text-center text-sm text-sky-deep underline">더 보기 (최근 300건)</a>}
      </details>

      <h2 id="list" className="scroll-mt-24 pt-2 font-jua text-2xl text-sky-ink">신청 목록</h2>
      <div className="flex flex-wrap gap-2">
        {[...cohorts, "all"].map((x) => (
          <a key={x} href={link({ c: x })} className={`rounded-full px-4 py-2 text-sm font-bold ${c === x ? "bg-sky-ink text-white" : "bg-white text-sky-ink"}`}>
            {x === "all" ? "전체 기수" : cohortLabel(x)}
          </a>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          { label: "전체 신청", value: `${all.length}명`, sub: `현장 ${count((a) => a.kind === "onsite")} · 불라방 ${count((a) => a.kind === "online")}`, href: link({ k: "all", p: "all", b: "all" }) },
          { label: "미납", value: `${count((a) => a.status === "pending")}명`, sub: "눌러서 미납만 보기", href: link({ p: "pending", b: "all" }), warn: true },
          { label: "납부 완료", value: `${count(isPaid)}명`, sub: won(all.filter(isPaid).reduce((s, a) => s + a.amount, 0)), href: link({ p: "paid" }) },
          { label: "불라방 교재 대기", value: `${count(bookTodo)}명`, sub: `데스크 ${count((a) => bookTodo(a) && a.pickup === "classroom")} · 택배 ${count((a) => bookTodo(a) && a.pickup === "delivery")}`, href: link({ k: "online", p: "all", b: "todo" }) },
          { label: "불라방 교재 완료", value: `${count((a) => a.kind === "online" && a.status === "shipped")}명`, sub: "수령·발송 완료", href: link({ k: "online", p: "all", b: "done" }) },
        ].map((s) => (
          <a key={s.label} href={s.href} className="card !p-4 text-center transition hover:ring-2 hover:ring-sky-main">
            <p className="text-xs text-slate-500">{s.label}</p>
            <p className={`font-jua mt-1 text-2xl ${s.warn ? "text-amber-600" : "text-sky-ink"}`}>{s.value}</p>
            <p className="mt-0.5 text-xs text-slate-400">{s.sub}</p>
          </a>
        ))}
      </div>

      <div className="card space-y-2 !p-4 text-sm">
        {[
          { name: "수강 형태", key: "k" as const, value: k, items: KIND_FILTERS },
          { name: "납부", key: "p" as const, value: p, items: PAY_FILTERS },
          { name: "불라방 교재", key: "b" as const, value: b, items: BOOK_FILTERS },
          { name: "수강증", key: "r" as const, value: r, items: RECEIPT_FILTERS },
        ].map((row) => (
          <div key={row.key} className="flex flex-wrap items-center gap-2">
            <span className="w-20 shrink-0 font-bold text-slate-500">{row.name}</span>
            {row.items.map(([v, label]) => {
              const n = chipCount(row.key, v, all, withCancelled);
              const alert = row.key === "r" && v === "review" && n > 0;
              return <a key={v} href={link({ [row.key]: v })} className={`${chip(row.value === v)}${alert && row.value !== v ? " !bg-amber-50 !text-amber-700" : ""}`}>{label} <span className="tabular-nums opacity-70">{n}</span></a>;
            })}
          </div>
        ))}
        <form className="flex items-center gap-2 pt-1">
          <span className="w-20 shrink-0 font-bold text-slate-500">검색</span>
          <input type="hidden" name="c" value={c} />
          {k !== "all" && <input type="hidden" name="k" value={k} />}
          {p !== "all" && <input type="hidden" name="p" value={p} />}
          {b !== "all" && <input type="hidden" name="b" value={b} />}
          {t !== "all" && <input type="hidden" name="t" value={t} />}
          {r !== "all" && <input type="hidden" name="r" value={r} />}
          <input name="q" defaultValue={q} placeholder="이름·입금자·번호" className="input !w-48 !py-2 text-sm" />
          {q && <a href={link({ q: "" })} className="text-slate-400 underline">지우기</a>}
        </form>
      </div>

      {/* 수강 시간 탭: 수강 형태·납부 필터와 같이 써요 (예: 현장 + 오전반) */}
      <div className={`grid gap-2 ${slotTabs.length > 3 ? "grid-cols-4" : "grid-cols-3"}`}>
        {slotTabs.map(([v, label]) => (
          <a key={v} href={link({ t: v })} className={`rounded-2xl px-3 py-3 text-center font-jua text-lg ${t === v ? "bg-sky-deep text-white shadow" : "bg-white text-sky-ink ring-1 ring-sky-main"}`}>
            {v !== "all" && <Icon name={slotIcon(v)} size={20} className="mr-1" />}{label} <span className="text-base">{v === "all" ? beforeSlot.length : beforeSlot.filter((a) => a.slot === v).length}명</span>
          </a>
        ))}
      </div>
      {courseTabs.length > 1 && (
        <div className="flex flex-wrap gap-1.5 text-sm">
          {(["all", ...courseTabs] as string[]).map((v) => (
            <a key={v} href={link({ co: v })} aria-current={co === v ? "page" : undefined} className={`rounded-full px-4 py-2 font-bold ${co === v ? "bg-sky-ink text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"}`}>{v === "all" ? "모든 반" : COURSES[v as CourseId].label} <span className="font-normal opacity-80">{v === "all" ? bySlot.length : bySlot.filter((a) => a.course === v).length}</span></a>
          ))}
        </div>
      )}

      {list.length === 0 && <p className="card text-center text-slate-500">해당하는 신청이 없어요.</p>}

      {list.length > 0 && (
        <CloseOnSubmitForm id="bulk" action={bulkConfirmPayment} className="card sticky top-2 z-10 flex flex-wrap items-center gap-2 !p-3 text-sm shadow-md">
          <label className="flex items-center gap-2 font-bold text-sky-ink">
            <SelectAll group="*" /> 보이는 {list.length}명 전체 선택
          </label>
          <span className="mx-1 h-5 w-px bg-sky-main" />
          {p === "cancelled" ? (
            <>
              <button formAction={adminReviveApps} className="btn-ghost !py-2 text-sm">선택 되살리기 (30분 새로)</button>
              <button formAction={adminConfirmCancelledApps} className="btn !py-2 !text-sm">선택 납부 확인</button>
            </>
          ) : (
            <>
              <button className="btn !py-2 !text-sm">선택 납부 확인</button>
              <button formAction={adminCancelApps} className="btn-ghost !py-2 text-sm">선택 취소 처리 (미입금)</button>
            </>
          )}
          <button formAction={bulkMarkBooksDone} className="btn !py-2 !text-sm">선택 교재 수령·발송 완료</button>
          <details className="relative">
            <summary className="btn-ghost cursor-pointer list-none !py-2 text-sm">반 변경</summary>
            <div className="absolute left-0 z-20 mt-1 flex gap-2 rounded-2xl bg-white p-3 shadow-lg">
              <select name="class" className="input !w-52 !py-2">
                {(Object.keys(COURSES) as CourseId[]).flatMap((co) =>
                  COURSES[co].tracks.map((t) => (
                    <option key={co + t} value={`${co}:${t}`}>{COURSES[co].label} {TRACKS[t]}</option>
                  )),
                )}
              </select>
              <button formAction={bulkChangeClass} className="btn-ghost whitespace-nowrap !py-2">변경</button>
            </div>
          </details>
          <details className="relative">
            <summary className="btn-ghost cursor-pointer list-none !py-2 text-sm">기수 변경</summary>
            <div className="absolute left-0 z-20 mt-1 flex gap-2 rounded-2xl bg-white p-3 shadow-lg">
              <input type="hidden" name="back" value={link({})} />
              <select name="cohort" defaultValue={movableCohorts(thisMonthKST()).find((x) => x !== c)} className="input !w-40 !py-2">
                {movableCohorts(thisMonthKST()).map((x) => <option key={x} value={x}>{cohortLabel(x)}</option>)}
              </select>
              <label className="flex items-center gap-1 whitespace-nowrap text-xs text-slate-500"><input type="checkbox" name="force" value="1" className="h-4 w-4" />같은 이름이 있어도 옮기기</label>
              <button formAction={bulkChangeCohort} className="btn-ghost whitespace-nowrap !py-2">옮기기</button>
            </div>
          </details>
          <details className="relative">
            <summary className="btn-ghost cursor-pointer list-none !py-2 text-sm">시간 변경</summary>
            <div className="absolute left-0 z-20 mt-1 flex gap-2 rounded-2xl bg-white p-3 shadow-lg">
              <select name="slot" className="input !w-36 !py-2">
                <option value="am">오전반</option>
                {slotTabs.some(([v]) => v === "af") && <option value="af">오후반</option>}
                <option value="pm">저녁반</option>
              </select>
              <button formAction={bulkChangeSlot} className="btn-ghost whitespace-nowrap !py-2">변경</button>
            </div>
          </details>
          {/* 강의 연장권: 체크한 납부 완료 학생에게 한 번에 (2026-12-31 Vella) */}
          <details className="lg:relative">
            <summary className="btn-ghost cursor-pointer list-none !py-2 text-sm">연장권 주기</summary>
            <div className="absolute inset-x-3 z-20 mt-1 space-y-2 lg:inset-x-auto lg:right-0 lg:w-72 rounded-2xl bg-white p-3 shadow-lg">
              <p className="text-xs text-slate-500">체크한 학생만 {cohortLabel(c)} 강의 · 자료 · LC 음원을 이 날짜까지 볼 수 있어요.</p>
              <div className="flex gap-2">
                <input type="date" name="extend_until" defaultValue={defaultExtend(lectureEnd)} className="input min-w-0 flex-1 !py-2" aria-label="연장 날짜" />
                <button formAction={giveExtend} className="btn whitespace-nowrap !py-2 !text-sm">주기</button>
              </div>
              <button formAction={removeExtend} formNoValidate className="text-xs text-slate-500 underline underline-offset-2">체크한 학생 연장권 빼기</button>
            </div>
          </details>
          <details className="relative ml-auto">
            <summary className="cursor-pointer list-none text-red-400">선택 삭제</summary>
            <button formAction={bulkRemove} className="absolute right-0 z-20 mt-1 whitespace-nowrap rounded-xl bg-red-50 px-3 py-2 font-bold text-red-600 shadow-lg">
              체크한 신청 모두 삭제 (되돌릴 수 없어요)
            </button>
          </details>
          <p className="w-full text-xs text-slate-500">납부 확인은 미납 학생만, 교재 완료는 납부 완료된 불라방 학생만 바뀌어요.</p>
        </CloseOnSubmitForm>
      )}

      {slotSections.map((sec) => (
        <div key={sec.sk} className="space-y-3">
          <label className={`flex items-center gap-3 rounded-2xl px-4 py-3 ${sec.slot ? "bg-sky-soft" : "bg-amber-50"}`}>
            <SelectAll group={`${sec.sk}-`} prefix />
            <h2 className={`flex items-center gap-1.5 font-jua text-2xl ${sec.slot ? "text-sky-ink" : "text-amber-700"}`}><Icon name={slotIcon(sec.slot)} size={28} />{slotTag(sec.slot)} <span className="text-lg">({sec.total}명)</span></h2>
          </label>
          {sec.groups.map((g) => {
            const pending = g.items.filter((a) => a.status === "pending").length;
            const onsite = g.items.filter((a) => a.kind === "onsite").length;
            return (
              <section key={g.key} className="card !p-4">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-sky-main pb-2">
                  <label className="flex items-center gap-2">
                    <SelectAll group={g.key} />
                    <h3 className="font-jua text-xl text-sky-ink">{g.title}</h3>
                  </label>
                  <span className="text-sm text-slate-500">{g.items.length}명 · 현장 {onsite} · 불라방 {g.items.length - onsite}</span>
                  {pending > 0 && <Badge tone="amber">미납 {pending}명</Badge>}
                </div>
                <ul className="divide-y divide-sky-soft">
                  {g.items.map((a) => <Row key={a.id} a={a} watched={watchIds.has(a.id)} group={g.key} mission={missions.get(a.id)} fresh={a.created_at > alerts.since} sum={sums.get(a.id)} back={link({})} bookOptions={classBookOptions(a, listRounds.get(a.cohort) ?? 1)} />)}
                </ul>
              </section>
            );
          })}
        </div>
      ))}

      <h2 id="setup" className="scroll-mt-24 pt-4 font-jua text-2xl text-sky-ink">설정</h2>
      <LoginModeCard />
      <ReceiptReviewBox apps={everything} part="setup" />
      <ReceiptLog />
      <PromoBox apps={everything} />

      <details id="settings" className="card !p-4">
        <summary className="font-jua cursor-pointer text-lg text-sky-ink"><Icon name="settings" size={24} className="mr-1" />기본 설정 (모집 기수 · 계좌 · 카페·블로그 주소)</summary>
        <div className="mt-4">
          <CloseOnSubmitForm action={saveSettings} className="card grid gap-4 sm:grid-cols-[10rem_7rem_1fr_auto] sm:items-end">
          <label>
            <span className="label">현재 모집 기수 <span className="font-normal text-slate-400">(비우면 자동: {cohortLabel(now)})</span></span>
            <input type="month" name="current_cohort" defaultValue={rawCohort} className="input" />
          </label>
          <label>
            <span className="label">학생에게 보여줄 입금 계좌</span>
            <input name="bank_account" defaultValue={account} className="input" placeholder="예: OO은행 000-0000-0000 (예금주)" />
          </label>
          <label className="sm:col-span-4">
            <span className="label">첫 수업 미션 · 네이버 카페 주소 <span className="font-normal text-slate-400">(비우면 숙제 게시판 주소)</span></span>
            <input type="url" name="cafe_url" defaultValue={cafeUrl} className="input" placeholder="https://cafe.naver.com/..." />
          </label>
          <label className="sm:col-span-4">
            <span className="label">첫 수업 미션 · 블로그 주소 <span className="font-normal text-slate-400">(비우면 blog.naver.com/vella_toeic)</span></span>
            <input type="url" name="blog_url" defaultValue={blogUrl} className="input" placeholder="https://blog.naver.com/..." />
          </label>
          <label className="sm:col-span-4">
            <span className="label">스터디 인증 게시판 링크 <span className="font-normal text-slate-400">(네이버 카페 &apos;문풀반 스터디 인증&apos; · 공지의 [인증하러 가기] 버튼)</span></span>
            <input type="url" name="study_board_url" defaultValue={studyBoardUrl} className="input" placeholder="https://cafe.naver.com/..." />
          </label>
          <label className="sm:col-span-3">
            <span className="label">네이버 카페 숙제 게시판 주소</span>
            <input type="url" name="cafe_homework_url" defaultValue={cafeHomeworkUrl} className="input" placeholder="https://cafe.naver.com/..." />
          </label>
          {CHAT_ON_SITE && <div className="space-y-2 rounded-2xl bg-[#fff9e0] p-3 sm:col-span-4">
            <p className="label !mb-0"><Icon name="chat" size={20} className="mr-1" />단톡방 (매달 새로 열어요) <span className="font-normal text-slate-500">· 학생은 자기 수강 달 방만, 그 반 개강 전날부터 그 달 열람 마감일까지 보여요 · 비우면 &apos;링크가 곧 올라와요&apos;</span></p>
            {chatRooms.map((r) => (
              <div key={r.month} className="grid gap-2 sm:grid-cols-[6rem_1fr_8rem] sm:items-center">
                <span className="font-jua text-sky-ink">{Number(r.month.slice(5, 7))}월 단톡방</span>
                <input type="url" name={`chat_url__${r.month}`} defaultValue={r.url} className="input" placeholder="https://open.kakao.com/..." aria-label={`${Number(r.month.slice(5, 7))}월 단톡방 오픈채팅 링크`} />
                <input name={`chat_code__${r.month}`} defaultValue={r.code} className="input" placeholder="참여코드" aria-label={`${Number(r.month.slice(5, 7))}월 단톡방 참여코드`} />
              </div>
            ))}
          </div>}
          <label className="sm:col-span-4">
            <span className="label"><Icon name="gift" size={20} className="mr-1" />벨라토익 카톡 채널 주소 <span className="font-normal text-slate-400">(선물 결과 카드의 [카톡 채널 열기] 버튼, 비우면 버튼 숨김)</span></span>
            <input type="url" name="kakao_channel_url" defaultValue={kakaoChannel} className="input" placeholder="https://pf.kakao.com/..." />
          </label>
          <label className="sm:col-span-4">
            <span className="label"><Icon name="clipboard" size={20} className="mr-1" />YBM 수강증 메뉴 위치 <span className="font-normal text-slate-400">(교재 신청서 &apos;수강증 불러오는 방법&apos; 2번에 그대로 나와요, 비우면 &apos;내 수강 정보에서&apos;)</span></span>
            <input name="receipt_menu" defaultValue={receiptMenu ?? ""} className="input" placeholder="예: YBM어학원 앱 → 마이페이지 → 수강증" maxLength={80} />
          </label>
          <button className="btn !py-3">저장</button>
          <p className="text-xs text-slate-500 sm:col-span-3">
            새 신청만 이 기수로 저장돼요.<br />바꿔도 지금 수업 중인 반에는 영향이 없어요.
          </p>
        </CloseOnSubmitForm>
          <p className="mt-3 rounded-2xl bg-sky-soft p-3 text-sm text-sky-ink"><Icon name="book" size={18} className="mr-1" />교재 회차는 자동이에요 · 이번 달 {roundOf(thisMonth)}회차 / 다음 달 {roundOf(movableCohorts(thisMonth)[1])}회차 <span className="text-slate-500">(홀수달 1회차, 짝수달 2회차)</span></p>
        </div>
      </details>
    </div>
  );
}
