import { REVIEW_BOOKING, REVIEW_PLACE, REVIEW_URL_KEY, reviewLink } from "@/lib/specialReview";
import { saveReviewUrl } from "@/app/reviewUrlActions";
import { getSetting } from "@/lib/db";
import { reviewPassesOfLecture, reviewImageUrls, purgeReviewImages, REVIEW_KEEP_DAYS } from "@/lib/db";
import { safe } from "@/lib/safe";
import Icon from "@/components/Icon";
import { isAdmin } from "@/lib/auth";
import { listApplications, expireSpecialDeposits, listDepositEvents, listOpenDepositEvents, listSpecialLectures, listSpecialMaterials, listSpecialRegistrations, listWaitingDeposits, isPreview, type SpecialLecture, type SpecialRegistration } from "@/lib/db";
import { cleanupSpecialFiles, publishSpecials, markDepositRefunded, addSpecialLecture, bulkSpecialOnsite, removeSpecialLecture, removeSpecialMaterial, removeSpecialRegistration, resolveDepositEvent, saveSpecialLecture, grantReviewPass } from "@/app/actions";
import { DEPOSIT_MINUTES, DEPOSIT_LABEL, SPECIAL_DEPOSIT, won, type DepositStatus } from "@/lib/config";
import SmsTest from "./SmsTest";
import SelectAll from "../SelectAll";
import { SPECIAL_CAPACITY, deadlineOf, kstLabel, needsDeposit, onsiteTaken, specialDay, specialRegistrationOpen, specialWhen } from "@/lib/special";
import { specialRefundsDue } from "@/lib/specialRefunds";
import AdminTabs from "../AdminTabs";
import LoginForm from "../LoginForm";
import CloseOnSubmitForm from "../CloseOnSubmitForm";
import UploadForm from "../audio/UploadForm";
import { extOf, isSpecialUpload } from "@/lib/uploadRules";
import { cohortUntil } from "@/lib/viewWindowServer";
import { todayKST } from "@/lib/config";

export const dynamic = "force-dynamic";
export const metadata = { title: "특강 관리 · vella_toeic", robots: { index: false } };

function LectureFields({ event }: { event?: SpecialLecture }) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
        <label><span className="label">날짜</span><input type="date" name="event_date" defaultValue={event?.event_date} required className="input" /></label>
        <label><span className="label">특강 제목</span><input name="title" defaultValue={event?.title} required placeholder="예: PART 5 액기스 특강" className="input" /></label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label><span className="label">시작 시각</span><input type="time" name="starts_at" defaultValue={event?.starts_at.slice(0, 5) ?? "10:00"} required className="input" /></label>
        <label><span className="label">종료 시각 (모르면 비워두기)</span><input type="time" name="ends_at" defaultValue={event?.ends_at?.slice(0, 5) ?? ""} className="input" /></label>
      </div>
      <label>
        <span className="label">신청 마감 일시 <span className="font-normal text-slate-400">(비우면 특강 전날 17:00)</span></span>
        <input type="datetime-local" name="registration_deadline" defaultValue={event?.registration_deadline ? new Date(Date.parse(event.registration_deadline) + 9 * 3600 * 1000).toISOString().slice(0, 16) : ""} className="input" />
      </label>
      <fieldset className="space-y-2 rounded-2xl bg-sky-soft p-3">
        <input type="hidden" name="rules" value="1" />
        <legend className="label">신청 규칙</legend>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="deposit_required" defaultChecked={event ? needsDeposit(event) : false} className="mt-0.5 h-4 w-4 accent-sky-deep" /><span><b>현장 보증금 1만 원</b> · 수강생·비수강생 모두, 30분 안 입금, 당일 현장 환급</span></label>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="review_required" defaultChecked={event?.review_required ?? false} className="mt-0.5 h-4 w-4 accent-sky-deep" /><span><b>수강생은 네이버 후기 필요</b> · 후기 캡처가 확인돼야 신청이 열려요 (비수강생은 바로 신청)</span></label>
        <label className="block text-sm">
          <span className="text-slate-600">신청 오픈 일시 <span className="text-slate-400">(비우면 공개하면 바로)</span></span>
          <input type="datetime-local" name="opens_at" defaultValue={event?.opens_at ? new Date(Date.parse(event.opens_at) + 9 * 3600 * 1000).toISOString().slice(0, 16) : ""} className="input" />
        </label>
      </fieldset>
      <label>
        <span className="label">자료 안내 문구 <span className="font-normal text-slate-400">(불라방 신청자 자료 위에 카드로 보여요 · 줄바꿈 그대로 · 괄호로 감싼 줄은 빨간 작은 글씨)</span></span>
        <textarea name="material_note" defaultValue={event?.material_note ?? ""} rows={5} className="input" placeholder={"벨라토익 특강 자료입니다\n(벨라토익의 소중한 자료입니다 무단 배포 금지!)"} />
      </label>
    </>
  );
}


const DEPOSIT_TONE: Record<DepositStatus, string> = {
  pending: "bg-amber-100 text-amber-700",
  paid: "bg-emerald-100 text-emerald-700",
  review: "bg-amber-100 text-amber-700",
  cancelled: "bg-slate-100 text-slate-400",
};
const kst = (iso: string) => new Date(iso).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });

// deposit=false: 12월부터 보증금 없는 특강 (보증금 칩·입금 확정 없음). 비수강생(prospect_id)은 '비수강생' 칩 + 휴대폰(당일 안내용)
function Roster({ title, items, onsiteForm, refunded, deposit = true }: { title: string; items: SpecialRegistration[]; onsiteForm?: string; refunded: Set<string>; deposit?: boolean }) {
  const sorted = [...items].sort((a, b) => b.created_at.localeCompare(a.created_at)); // 최신 신청이 위
  return (
    <div className="mt-3">
      <h4 className="font-jua text-sky-deep">{title} · {items.length}명</h4>
      {sorted.length === 0 ? <p className="mt-1 text-xs text-slate-400">신청자 없음</p> : (
        <ul className="divide-y divide-sky-soft">
          {sorted.map((r) => {
            const d = r.deposit ?? "pending";
            return (
              <li key={r.id} className={`flex items-center justify-between gap-3 py-2 text-[15px] ${d === "cancelled" ? "opacity-50" : ""}`}>
                <span className="flex flex-wrap items-center gap-1.5">
                  {onsiteForm && <input type="checkbox" name="ids" value={r.id} form={onsiteForm} aria-label={`${r.name} 선택`} className="h-4 w-4 accent-sky-deep" />}
                  {r.application_id ? <a href={`/admin/students/${r.application_id}`} className="font-bold text-sky-ink underline decoration-sky-main underline-offset-2">{r.name}</a> : <b className="text-sky-ink">{r.name}</b>}
                  {r.prospect_id && <span className="rounded-full bg-violet-100 px-2 py-0.5 text-xs font-bold text-violet-700">비수강생</span>}
                  {r.prospect_id && r.phone && <span className="text-xs text-slate-500">{r.phone.replace(/^(\d{3})(\d{3,4})(\d{4})$/, "$1-$2-$3")}</span>}
                  {r.application_id && refunded.has(r.application_id) && <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-bold text-slate-600">수강 환불</span>}
                  {r.deposit_refunded_at && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-700">보증금 환불 완료</span>}
                  {onsiteForm && deposit && <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${DEPOSIT_TONE[d]}`}>{d === "review" ? "입금 대기" : DEPOSIT_LABEL[d]}</span>}
                  <span className="text-xs text-slate-400">신청 {kst(r.created_at)}</span>
                </span>
                <details className="text-sm">
                  <summary className="cursor-pointer text-red-400">삭제</summary>
                  <CloseOnSubmitForm action={removeSpecialRegistration} className="mt-1">
                    <input type="hidden" name="id" value={r.id} />
                    <button className="rounded-xl bg-red-50 px-3 py-1 font-bold text-red-600">{r.name} 신청 삭제</button>
                  </CloseOnSubmitForm>
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

const shiftDay = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

export default async function SpecialAdminPage({ searchParams }: { searchParams: Promise<{ old?: string; cleaned?: string }> }) {
  if (!(await isAdmin())) return <LoginForm preview={isPreview} />;
  const { old, cleaned } = await searchParams;
  await expireSpecialDeposits(DEPOSIT_MINUTES);
  const [events, depositEvents, waitingDeposits, apps, refundsDue] = await Promise.all([listSpecialLectures(), listDepositEvents(20).then(async (r) => [...r, ...(await listOpenDepositEvents()).filter((e) => !r.some((x) => x.id === e.id))]), listWaitingDeposits(), listApplications(), specialRefundsDue()]);
  const refunded = new Set(apps.filter((a) => a.status === "refunded").map((a) => a.id));
  // 후기 캡처는 특강 3일 뒤 자동 삭제 (이 화면을 열 때)
  await safe("special.reviewPurge", () => purgeReviewImages(events.filter((e) => e.review_required && shiftDay(e.event_date, REVIEW_KEEP_DAYS) < todayKST()).map((e) => e.id)), 0);
  const drafts = events.filter((e) => e.published === false);
  const toCheck = depositEvents.filter((e) => e.target === "special" && (e.result === "review" || e.result === "unmatched"));
  const webhookOn = (process.env.DEPOSIT_WEBHOOK_TOKEN ?? "").length >= 16;
  // 열람 마감(그 특강 달 기수의 다음 달 개강 전날)이 지난 특강은 기본으로 숨겨요 (기록은 보관)
  const today = todayKST();
  const untilOf = new Map(await Promise.all([...new Set(events.map((e) => e.event_date.slice(0, 7)))].map(async (c) => [c, await cohortUntil(c)] as const)));
  const isPast = (e: SpecialLecture) => (untilOf.get(e.event_date.slice(0, 7)) ?? e.event_date) < today;
  const pastCount = events.filter(isPast).length;
  const byNewest = [...events].sort((a, b) => {
    const pa = a.event_date < today, pb = b.event_date < today;
    if (pa !== pb) return pa ? 1 : -1;
    return pa ? b.event_date.localeCompare(a.event_date) : a.event_date.localeCompare(b.event_date);
  });
  const rows = await Promise.all(byNewest.filter((e) => old || !isPast(e)).map(async (event) => ({
    event,
    registrations: await listSpecialRegistrations(event.id),
    materials: await listSpecialMaterials(event.id),
  })));

  const reviewUrl = reviewLink(await getSetting(REVIEW_URL_KEY));
  return (
    <div className="space-y-6 pt-8">
      <AdminTabs active="special" />
      {/* 네이버 후기 쓰는 곳 주소: 학생 '네이버 후기 쓰는 방법' 안내의 [후기 쓰러 가기] 버튼 (2026-12-16 Vella) */}
      <details className="card !p-4" open={!reviewUrl}>
        <summary className="cursor-pointer font-jua text-lg text-sky-ink">네이버 후기 쓰는 곳 주소 <span className={`font-body text-sm font-normal ${reviewUrl ? "text-emerald-700" : "text-red-500"}`}>· {reviewUrl ? "넣었어요" : "아직 비어 있어요"}</span></summary>
        <CloseOnSubmitForm action={saveReviewUrl} className="mt-3 flex flex-wrap items-end gap-2">
          <label className="min-w-0 flex-1"><span className="label">네이버 지도에서 학원 화면 [공유] → 주소 복사</span><input type="url" name="review_url" defaultValue={reviewUrl} placeholder="https://naver.me/..." className="input" /></label>
          <button className="btn !py-2 !text-sm">저장</button>
        </CloseOnSubmitForm>
        <p className="mt-2 text-xs text-slate-500">후기가 필요한 특강의 학생 화면 &lsquo;네이버 후기 쓰는 방법&rsquo;에 [후기 쓰러 가기] 버튼으로 나와요. 비우면 버튼 없이 &lsquo;{REVIEW_PLACE} 검색 → [예약] 탭 {REVIEW_BOOKING}&rsquo; 안내만 보여요. 네이버 주소(naver.me · naver.com)만 저장돼요.{reviewUrl && <> <a href={reviewUrl} target="_blank" rel="noopener noreferrer" className="text-sky-deep underline">지금 주소 열어 보기</a></>}</p>
      </details>

      {drafts.length > 0 && (
        <form action={publishSpecials} className="flex flex-wrap items-center gap-3 rounded-3xl border-2 border-dashed border-amber-300 bg-amber-50 p-4 text-sm">
          {drafts.map((d) => <input key={d.id} type="hidden" name="ids" value={d.id} />)}
          <p className="font-jua text-lg text-amber-700"><Icon name="doc" size={22} className="mr-1" />공개 전 초안 {drafts.length}개</p>
          <p className="text-slate-600">{drafts.map((d) => `${specialDay(d.event_date)} ${d.title}`).join(" · ")} — 날짜·시간·제목을 확인하고 공개해 주세요.</p>
          <button className="btn ml-auto !py-2 !text-sm">초안 모두 공개</button>
        </form>
      )}

      {refundsDue.length > 0 && (
        <CloseOnSubmitForm id="refunds" action={markDepositRefunded} className="block rounded-3xl border-2 border-red-300 bg-red-50 p-5">
          <p className="flex items-center gap-1.5 font-jua text-2xl text-red-600"><Icon name="coins" size={30} />특강 보증금 환불 필요 {refundsDue.length}명</p>
          <p className="mt-1 text-sm text-slate-600">수강을 환불한 학생이 아직 열리지 않은 특강에 보증금을 냈어요. 보증금 {won(SPECIAL_DEPOSIT)}을 계좌로 돌려준 뒤 체크하고 [환불 완료]를 눌러 주세요. (신청은 취소로 바뀌어요)</p>
          <label className="mt-3 flex items-center gap-2 text-sm font-bold text-sky-ink"><SelectAll group="refunds" /> {refundsDue.length}명 전체 선택</label>
          <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
            {refundsDue.map(({ registration: r, event }) => (
              <li key={r.id}>
                <label className="flex items-center gap-2 rounded-xl bg-white p-2.5 text-sm">
                  <input type="checkbox" name="ids" value={r.id} data-group="refunds" className="h-5 w-5 accent-sky-deep" />
                  <b className="text-sky-ink">{r.name}</b>
                  <span className="text-slate-500">{specialDay(event.event_date)} {event.title}</span>
                  <span className="ml-auto text-xs text-slate-400">입금 {r.deposit_paid_at ? kst(r.deposit_paid_at) : "확인됨"}</span>
                </label>
              </li>
            ))}
          </ul>
          <button className="btn mt-3 w-full !py-3 !text-base">체크한 학생 보증금 환불 완료</button>
        </CloseOnSubmitForm>
      )}

      {toCheck.length > 0 && (
        <section className="rounded-3xl border-2 border-red-200 bg-red-50 p-5">
          <p className="flex items-center gap-1.5 font-jua text-xl text-red-600"><Icon name="siren" size={26} />입금 문자 확인 필요 {toCheck.length}건</p>
          <p className="mt-1 text-sm text-slate-600">자동으로 확정하지 못한 입금이에요. 맞는 신청을 골라 확정하거나, 관계없는 입금이면 [무시]를 눌러 주세요.</p>
          <ul className="mt-3 space-y-2">
            {toCheck.map((e) => (
              <li key={e.id} className="rounded-2xl bg-white p-3 text-sm">
                <p><b className="text-sky-ink">{e.name || "(이름 못 읽음)"}</b> · {e.amount ? won(e.amount) : "금액 못 읽음"} · {kst(e.received_at)} · <span className="text-red-500">{e.result === "review" ? "같은 이름 대기 신청 여러 건" : "일치하는 신청 없음"}</span></p>
                <CloseOnSubmitForm action={resolveDepositEvent} className="mt-2 flex flex-wrap gap-2">
                  <input type="hidden" name="event_id" value={e.id} />
                  <select name="registration_id" className="input !w-auto min-w-0 flex-1 !py-2">
                    <option value="">관계없는 입금 (무시)</option>
                    {waitingDeposits
                      .sort((x, y) => Number(y.name === e.name) - Number(x.name === e.name))
                      .map((r) => <option key={r.id} value={r.id}>{r.name} · {DEPOSIT_LABEL[r.deposit ?? "pending"]} · 신청 {kst(r.created_at)}</option>)}
                  </select>
                  <button className="btn !py-2 !text-sm">처리</button>
                </CloseOnSubmitForm>
              </li>
            ))}
          </ul>
        </section>
      )}

      <details className="card">
        <summary className="font-jua cursor-pointer text-lg text-sky-ink"><Icon name="mail" size={22} className="mr-1" />입금 문자 자동 확인 {webhookOn ? "· 켜짐" : "· 꺼짐 (토큰 설정 필요)"}</summary>
        <div className="mt-3 space-y-3 text-sm text-slate-600">
          <p>아이폰 단축어가 은행 입금 문자를 보내면, 입금자명과 {won(SPECIAL_DEPOSIT)}이 맞는 &apos;입금 대기&apos; 현장 신청을 자동으로 확정해요. 문자 원문은 저장하지 않아요.</p>
          <p className="font-bold text-sky-ink">은행 문자가 잘 읽히는지 확인하기</p>
          <SmsTest />
        </div>
      </details>

      {/* 접어 둬요 (2026-12-17 Vella) — 제목 줄을 누르면 펼쳐져요 */}
      <details className="card group space-y-3">
        <summary className="flex cursor-pointer list-none items-baseline justify-between [&::-webkit-details-marker]:hidden">
          <span className="flex items-center gap-1 font-jua text-xl text-sky-ink"><Icon name="mail" size={24} />입금 문자 수신 기록</span>
          <span className="text-xs text-slate-400">최근 20건 · 특강 보증금·교재비 · <span className="text-sky-deep group-open:hidden">펼치기</span><span className="hidden group-open:inline">접기</span></span>
        </summary>
        {depositEvents.length === 0 ? (
          <p className="text-sm text-slate-500">아직 받은 입금 문자가 없어요. 단축어로 테스트하면 여기에 바로 나타나요.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead>
                <tr className="border-b border-sky-main text-slate-500">
                  <th className="py-2 pr-2">받은 시각</th>
                  <th className="py-2 pr-2">종류</th>
                  <th className="py-2 pr-2">입금자명</th>
                  <th className="py-2 pr-2">금액</th>
                  <th className="py-2">매칭 결과</th>
                </tr>
              </thead>
              <tbody>
                {depositEvents.map((e) => {
                  const result = {
                    matched: { label: "자동 확정", tone: "bg-emerald-100 text-emerald-700" },
                    resolved: { label: "직접 확정", tone: "bg-emerald-100 text-emerald-700" },
                    review: { label: "확인 필요 · 같은 이름 여러 건", tone: "bg-red-100 text-red-600" },
                    waiting: { label: "신청서 기다리는 중", tone: "bg-amber-100 text-amber-700" },
                    unmatched: { label: !e.name ? "확인 필요 · 문자를 못 읽음" : "확인 필요 · 맞는 신청 없음", tone: "bg-red-100 text-red-600" },
                    dismissed: { label: "무시", tone: "bg-slate-100 text-slate-500" },
                  }[e.result];
                  return (
                    <tr key={e.id} className="border-b border-sky-soft align-top">
                      <td className="whitespace-nowrap py-2 pr-2 text-slate-500">{kst(e.received_at)}</td>
                      <td className="whitespace-nowrap py-2 pr-2 text-slate-500">{e.target === "book" ? "교재비" : "특강"}</td>
                      <td className="py-2 pr-2 font-bold text-sky-ink">{e.name || "?"}</td>
                      <td className="whitespace-nowrap py-2 pr-2">{e.amount ? won(e.amount) : "?"}</td>
                      <td className="py-2">
                        <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-bold ${result.tone}`}>{result.label}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </details>


      {cleaned !== undefined && <p className="card !bg-emerald-50 text-center font-bold text-emerald-700"><Icon name="trash" size={20} className="mr-1" />보관함에서 지운 특강의 자료 파일 {Number(cleaned) || 0}개를 정리했어요</p>}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-slate-50 px-4 py-2.5 text-sm text-slate-500">
        {pastCount > 0 && <span><Icon name="parcel" size={16} className="mr-1" />열람 기간이 끝난 특강 {pastCount}개 {old ? "도 함께 보고 있어요" : "는 숨겨 뒀어요 (기록은 보관)"}</span>}
        {pastCount > 0 && <a href={old ? "/admin/special" : "/admin/special?old=1"} className="font-bold text-sky-deep underline">{old ? "숨기기" : "지난 특강 보기"}</a>}
        <form action={cleanupSpecialFiles} className="ml-auto"><button className="rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-600 ring-1 ring-slate-300"><Icon name="trash" size={14} className="mr-1" />지운 특강의 자료 파일 보관함 정리</button></form>
      </div>

      {rows.length === 0 && <p className="card text-center text-slate-500">{events.length === 0 ? "등록된 특강이 없어요." : "다가오거나 열람 중인 특강이 없어요."}</p>}

      {rows.map(({ event, registrations, materials }) => {
        const onsite = registrations.filter((r) => r.mode === "onsite");
        const online = registrations.filter((r) => r.mode === "online");
        return (
          <section key={event.id} className={`card space-y-5 ${event.published === false ? "!border-2 !border-dashed !border-amber-300" : ""}`}>
            <div>
              <p className="text-sm text-slate-500">{specialWhen(event)}</p>
              <p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm">
                {event.published === false ? (
                  <>
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-700">초안 · 학생에게 안 보여요</span>
                    <form action={publishSpecials} className="inline"><input type="hidden" name="ids" value={event.id} /><button className="btn !px-3 !py-1 !text-xs">공개</button></form>
                  </>
                ) : null}
                <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${specialRegistrationOpen(event) ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"}`}>{specialRegistrationOpen(event) ? "모집 중" : "마감"}</span>
                <span className="ml-2 text-slate-500">{needsDeposit(event) ? "보증금 · " : ""}{event.review_required ? "후기 필요 · " : ""}{event.replay_until ? `다시 보기 ${specialDay(event.replay_until)}까지 · ` : ""}{event.opens_at ? `오픈 ${kstLabel(event.opens_at)} · ` : ""}신청 마감 {kstLabel(deadlineOf(event))}{event.registration_deadline ? "" : " (자동: 전날 17:00)"}</span>
              </p>
              <h2 className="font-jua text-2xl text-sky-ink">{event.title}</h2>
              <p className="text-sm text-slate-600">현장 {onsite.length}명 · 불라방 {online.length}명</p>
            </div>

            <details className="rounded-2xl bg-sky-soft p-4">
              <summary className="cursor-pointer font-bold text-sky-ink">날짜·시간·제목·유튜브 링크 수정</summary>
              <CloseOnSubmitForm action={saveSpecialLecture} className="mt-3 grid gap-3">
                <input type="hidden" name="id" value={event.id} />
                <LectureFields event={event} />
                <label><span className="label">불라방 유튜브 링크</span><input type="url" name="youtube_url" defaultValue={event.youtube_id ? `https://youtu.be/${event.youtube_id}` : ""} placeholder="https://youtu.be/..." className="input" /></label>
                <button className="btn-ghost justify-self-start !py-2">저장</button>
              </CloseOnSubmitForm>
              <details className="mt-4 text-sm">
                <summary className="cursor-pointer text-red-400">특강 삭제</summary>
                <CloseOnSubmitForm action={removeSpecialLecture} className="mt-2">
                  <input type="hidden" name="id" value={event.id} />
                  <button className="rounded-xl bg-red-50 px-3 py-2 font-bold text-red-600">이 특강과 신청 명단·자료 모두 삭제 (되돌릴 수 없어요)</button>
                </CloseOnSubmitForm>
              </details>
            </details>

            <div className="rounded-2xl border border-sky-main/60 p-4">
              <h3 className="font-jua text-lg text-sky-ink">불라방 자료 · 유튜브</h3>
              <p className="mt-1 text-sm text-slate-500">불라방 신청자가 강의실 이름·비밀번호로 로그인하면 [특강 신청] 페이지에서 볼 수 있어요.</p>
              <p className="mt-2 text-sm">
                유튜브: {event.youtube_id
                  ? <a href={`https://youtu.be/${event.youtube_id}`} target="_blank" rel="noreferrer" className="text-sky-deep underline">youtu.be/{event.youtube_id}</a>
                  : <span className="text-slate-400">아직 없어요 (위 수정 메뉴에서 등록)</span>}
              </p>
              {materials.length > 0 ? (
                <ul className="mt-2 space-y-1">
                  {materials.map((material) => (
                    <li key={material.id} className="flex items-center justify-between gap-2 text-sm">
                      {isSpecialUpload(material.storage_path)
                        ? <a href={`/special/material/${material.id}`} target="_blank" rel="noreferrer" className="text-sky-deep underline"><Icon name="doc" size={16} className="mr-1" />{material.file_name} <span className="text-xs text-slate-500">· {extOf(material.storage_path ?? "").toUpperCase()} 파일</span></a>
                        : material.link_url
                        ? <a href={material.link_url} target="_blank" rel="noreferrer" className="text-sky-deep underline"><Icon name="link" size={16} className="mr-1" />{material.file_name} <span className="text-xs font-bold text-amber-600">드라이브 링크 (파일로 다시 올리고 삭제하면 더 안전해요)</span></a>
                        : <span><Icon name="doc" size={16} className="mr-1" />{material.file_name} <span className="text-xs font-bold text-amber-600">예전 파일 (이사 후 없음 → 링크로 다시 등록하고 삭제해 주세요)</span></span>}
                      <form action={removeSpecialMaterial}>
                        <input type="hidden" name="id" value={material.id} />
                        <button className="text-red-400 underline">자료 삭제</button>
                      </form>
                    </li>
                  ))}
                </ul>
              ) : <p className="mt-2 text-sm text-slate-500">아직 등록한 자료가 없어요.</p>}
              <div className="mt-3"><UploadForm kind="special" cohort={event.id} titlePlaceholder="자료 제목 (예: PART 5 액기스 자료)" /></div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <h3 className="font-jua text-lg text-sky-ink">신청 명단 {registrations.length}명</h3>
                <a href={`/admin/special/csv?id=${event.id}`} className="btn-ghost !py-2 text-sm">CSV 받기</a>
              </div>
              <Roster title={`현장 (정원 ${onsiteTaken(onsite)}/${SPECIAL_CAPACITY} · 비수강생 ${onsite.filter((r) => r.prospect_id && r.deposit !== "cancelled").length})`} items={onsite} onsiteForm={needsDeposit(event) ? `onsite-${event.id}` : undefined} deposit={needsDeposit(event)} refunded={refunded} />
              {!needsDeposit(event) && <p className="mt-1 text-xs text-slate-500">보증금이 없는 특강이에요 · 신청하면 바로 확정돼요.</p>}
              {event.review_required && <ReviewShots eventId={event.id} eventDate={event.event_date} names={new Map(apps.map((x) => [x.id, x.name]))} />}
              {event.review_required && (
                <CloseOnSubmitForm action={grantReviewPass} className="mt-2 flex flex-wrap items-center gap-2 rounded-2xl bg-sky-soft p-3 text-sm">
                  <input type="hidden" name="event_id" value={event.id} />
                  <span className="text-slate-600">네이버 후기 필요 특강 · 캡처가 자동으로 확인되지 않은 학생은 이름으로 직접 열어 줘요</span>
                  <input name="name" placeholder="학생 이름" required className="input !w-36 !py-1.5 text-sm" />
                  <button className="btn !px-4 !py-1.5 !text-sm">후기 확인 · 신청 열어 주기</button>
                </CloseOnSubmitForm>
              )}
              {needsDeposit(event) && onsite.length > 0 && (
                <CloseOnSubmitForm id={`onsite-${event.id}`} action={bulkSpecialOnsite} className="mt-2 space-y-2 rounded-2xl bg-amber-50 p-3 text-sm">
                  <p className="text-slate-600">
                    보증금 {won(SPECIAL_DEPOSIT)} · 입금 대기 {onsite.filter((r) => !r.deposit || r.deposit === "pending" || r.deposit === "review").length}명 · 확정 {onsite.filter((r) => r.deposit === "paid").length}명
                  </p>
                  <label className="flex items-center gap-2 font-bold text-sky-ink"><SelectAll group="*" /> 현장 신청 전체 선택</label>
                  <div className="flex flex-wrap gap-2">
                    <button name="op" value="confirm" className="btn !py-2 !text-sm">선택 입금 확정</button>
                    <button name="op" value="pending" className="btn-ghost !py-2 text-sm">입금 대기로 되돌리기</button>
                  </div>
                  <p className="text-xs text-slate-500">입금 문자가 오면 자동으로 확정돼요. 신청 후 {DEPOSIT_MINUTES}분 안에 입금이 없으면 자동 취소돼요. 보증금은 특강 당일 현장에서 돌려주세요.</p>
                </CloseOnSubmitForm>
              )}
              <Roster title="불라방" items={online} refunded={refunded} />
            </div>
          </section>
        );
      })}

      {/* 특강 추가하기는 맨 아래 (2026-12-17 Vella) */}
      <details className="card">
        <summary className="font-jua cursor-pointer text-lg text-sky-ink">+ 특강 추가하기</summary>
        <CloseOnSubmitForm action={addSpecialLecture} className="mt-3 grid gap-3">
          <LectureFields />
          <button className="btn justify-self-start !py-2 !text-sm">특강 추가</button>
        </CloseOnSubmitForm>
      </details>
    </div>
  );
}

// 올라온 후기 캡처 (SQL 106): 자동 확인을 통과한 학생의 후기 화면. 특강 3일 뒤 사진은 지워지고 이름만 남아요.
async function ReviewShots({ eventId, eventDate, names }: { eventId: string; eventDate: string; names: Map<string, string> }) {
  const passes = await safe("special.reviews", () => reviewPassesOfLecture(eventId), []);
  if (passes.length === 0) return <p className="mt-2 rounded-2xl bg-[#f3f9fd] px-3 py-2 text-sm text-slate-500">아직 올라온 후기가 없어요.</p>;
  const urls = await safe("special.reviewUrls", () => reviewImageUrls(passes.map((x) => x.image_path ?? "").filter(Boolean)), new Map<string, string>());
  const sorted = [...passes].sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""));
  const shots = sorted.filter((x) => x.image_path && urls.get(x.image_path));
  const byAdmin = sorted.filter((x) => x.via === "admin"); // 쌤이 이름으로 열어 준 학생 — 눌렀을 때 바로 보이게 접지 않고 보여줘요 (2026-12-17 Vella: 눌러도 변화가 없어 보였어요)
  return (<>
    {byAdmin.length > 0 && <p className="mt-2 rounded-2xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800"><b>쌤이 열어 준 학생 {byAdmin.length}명</b> · {byAdmin.map((x) => names.get(x.application_id) ?? "(이름 없음)").join(" · ")} <span className="text-emerald-700">— 이제 이 학생은 후기 없이 신청할 수 있어요(신청 마감 전까지).</span></p>}
    <details className="mt-2 rounded-2xl bg-[#f3f9fd] p-3 text-sm" open={shots.length > 0 && shots.length <= 6}>
      <summary className="cursor-pointer font-bold text-sky-ink">올라온 후기 {passes.length}명 <span className="font-normal text-slate-500">· 사진 {shots.length}장 (특강 {REVIEW_KEEP_DAYS}일 뒤 {specialDay(shiftDay(eventDate, REVIEW_KEEP_DAYS))}까지 보여요)</span></summary>
      {shots.length > 0 && (
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {shots.map((x) => (
            <a key={x.application_id} href={urls.get(x.image_path!)} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl bg-white ring-1 ring-slate-200">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={urls.get(x.image_path!)} alt={`${names.get(x.application_id) ?? "학생"} 후기 캡처`} loading="lazy" className="block h-56 w-full object-cover object-top" />
              <span className="block px-2 py-1.5 text-xs"><b className="text-sky-ink">{names.get(x.application_id) ?? "(이름 없음)"}</b> <span className="text-slate-500">· 눌러서 크게</span></span>
            </a>
          ))}
        </div>
      )}
      <p className="mt-2 text-xs leading-relaxed text-slate-600">
        {sorted.map((x) => `${names.get(x.application_id) ?? "(이름 없음)"}${x.via === "admin" ? "(쌤이 열어 줌)" : x.image_path ? "" : "(사진 없음)"}`).join(" · ")}
      </p>
    </details>
  </>);
}
