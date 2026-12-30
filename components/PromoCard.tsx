import Icon from "@/components/Icon";
import { won } from "@/lib/config";

// 후기 이벤트 교재비 할인 안내 (신청서 · 확인 창 · 신청 완료 화면이 같은 모양)
export default function PromoCard({ amount, discount }: { amount: number; discount: number }) {
  if (discount <= 0) return null;
  return (
    <div className="promo-card rounded-2xl border border-[#f2e2b8] bg-[#fff9ec] p-4 text-center">
      <p className="font-jua text-lg text-sky-ink"><Icon name="gift" size={24} className="mr-1" />후기 이벤트 참여하셨네요!</p>
      <p className="mt-1 text-[15px] text-slate-700">교재비 <b className="text-sky-deep">{won(discount)} 할인</b>이 적용됐어요.</p>
      <p className="mt-1 text-[15px] text-slate-600"><s className="text-slate-400">{won(amount + discount)}</s> → <b className="font-jua text-xl text-sky-ink">{won(amount)}</b></p>
    </div>
  );
}
