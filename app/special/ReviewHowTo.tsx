// '네이버 후기 쓰는 방법' 안내 (후기 캡처 올리기 칸 안 · 수강증 안내 ReceiptHowTo와 같은 모양, 2026-12-16 Vella)
// url: 관리 [특강 관리]의 '네이버 후기 쓰는 곳 주소'(settings review_url). 비어 있으면 검색해서 찾아가는 방법만 안내해요.
import { REVIEW_BOOKING, REVIEW_PLACE } from "@/lib/specialReview";

const num = "grid h-6 w-6 shrink-0 place-items-center rounded-full bg-sky-deep text-xs text-white";

export default function ReviewHowTo({ url, open = true }: { url?: string; open?: boolean }) {
  return (
    <details open={open} className="group rounded-2xl bg-sky-soft/70 p-4">
      <summary className="flex cursor-pointer list-none items-center justify-between font-bold text-sky-ink [&::-webkit-details-marker]:hidden">
        네이버 후기 쓰는 방법
        <span className="text-sm font-normal text-sky-deep group-open:hidden">펼치기</span>
        <span className="hidden text-sm font-normal text-slate-400 group-open:inline">접기</span>
      </summary>
      <div className="mt-3 grid gap-4 sm:grid-cols-[1fr_13rem] sm:items-start">
        <ol className="space-y-2.5 text-[15px] leading-relaxed text-slate-700">
          <li className="flex gap-2.5"><b className={num}>1</b><span>네이버 <b>{REVIEW_PLACE}</b> 화면의 <b>[예약]</b> 탭에서 <b>&lsquo;{REVIEW_BOOKING}&rsquo;</b>(무료)을 예약해요. <b>학원에서 예약을 확정해 주면</b> 리뷰를 쓸 수 있어요. <span className="text-sm text-slate-500">수강료 결제 영수증이 있으면 예약 없이 영수증 인증으로 바로 쓸 수 있어요.</span></span></li>
          <li className="flex gap-2.5"><b className={num}>2</b><span><b>[리뷰]</b> 탭에서 <b>&lsquo;벨라토익&rsquo;을 넣어 열공하는 사진과 함께</b> 수업을 들으며 느낀 점을 솔직하게 써 주세요.</span></li>
          <li className="flex gap-2.5"><b className={num}>3</b><span><b>학원 이름과 내가 쓴 후기 글</b>이 한 화면에 보이게 <b>캡처</b>해서 아래 <b>[후기 캡처 올리기]</b>로 올리면 5~10초 뒤 바로 신청이 열려요. <span className="text-sm text-slate-500">(로그인하면 특강 신청서에 버튼이 보여요)</span></span></li>
        </ol>
        <figure className="mx-auto w-full max-w-[13rem]" aria-label="후기 화면 예시">
          <div className="overflow-hidden rounded-2xl bg-white p-3 text-slate-700 shadow-md ring-1 ring-sky-main/40">
            <p className="text-sm font-bold text-slate-800">{REVIEW_PLACE}</p>
            <p className="mt-1.5 flex gap-2 border-b border-slate-200 pb-1 text-[11px] text-slate-400"><span>홈</span><span>소식</span><b className="rounded bg-amber-300 px-1 text-amber-900">예약</b><span>리뷰</span><span>사진</span></p>
            <p className="mt-1.5 text-[12px] font-bold text-sky-deep">{REVIEW_BOOKING}</p>
            <p className="text-[11px] text-slate-500">무료</p>
            <div className="mt-2 rounded-xl bg-sky-soft/70 p-2 text-[11px] leading-relaxed">
              <p className="mb-1"><span className="rounded bg-amber-300 px-1 font-bold text-amber-900">내가 쓴 리뷰</span></p>
              {/* 후기 예시 글은 쓰지 않아요 (2026-12-17 Vella: 학생이 따라 쓰지 않게) — 글 자리만 회색 줄로 */}
              <span className="block h-1.5 w-full rounded bg-slate-300/70" /><span className="mt-1 block h-1.5 w-4/5 rounded bg-slate-300/70" /><span className="mt-1 block h-1.5 w-3/5 rounded bg-slate-300/70" />
            </div>
          </div>
          <figcaption className="mt-1 text-center text-[11px] text-slate-400">예시 화면 ([예약] 탭에서 예약 → 확정되면 리뷰 쓰기)</figcaption>
        </figure>
      </div>
      {url && <a href={url} target="_blank" rel="noopener noreferrer" className="btn mt-3 w-full !py-2.5">후기 쓰러 가기 ↗</a>}
      <ul className="mt-3 space-y-1 border-t border-sky-main/40 pt-3 text-xs leading-relaxed text-slate-500">
        <li>· 예약 확정까지 시간이 걸릴 수 있어요. 특강 신청 마감 전에 여유 있게 예약해 주세요.</li>
        <li>· 내가 직접 쓴 후기만 올려 주세요. 같은 캡처를 다른 학생이 올리면 확인되지 않아요.</li>
        <li>· 캡처를 자르거나 꾸미면 자동 확인이 안 될 수 있어요. 글자가 또렷하게 보이면 돼요.</li>
        <li>· 후기를 썼는데 계속 확인이 안 되면 Vella쌤에게 말해 주세요. 직접 열어 드려요.</li>
      </ul>
    </details>
  );
}
