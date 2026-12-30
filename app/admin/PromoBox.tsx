import Link from "next/link";
import Icon from "@/components/Icon";
import { COURSES, won, type CourseId } from "@/lib/config";
import { getSetting, type Application } from "@/lib/db";
import { isActive } from "@/lib/access";
import { parsePromo, PROMO_AMOUNT, PROMO_KEY } from "@/lib/promo";
import { signupMonths } from "@/lib/signupMonthsServer";
import { savePromo } from "@/app/actions";
import CloseOnSubmitForm from "./CloseOnSubmitForm";

// 후기 이벤트 교재비 할인 명단: 여기 적은 이름이 그 달 그 반으로 신청하면 할인된 금액으로 안내돼요 (2026-12-30 Vella)
export default async function PromoBox({ apps }: { apps: Application[] }) {
  const promo = parsePromo(await getSetting(PROMO_KEY));
  const cohort = promo?.cohort ?? (await signupMonths()).at(-1)?.cohort ?? "";
  const used = (n: string) => apps.find((a) => a.cohort === promo?.cohort && a.name === n && isActive(a) && (a.discount ?? 0) > 0);
  return (
    <details id="promo" className="card !p-4">
      <summary className="font-jua cursor-pointer text-lg text-sky-ink"><Icon name="gift" size={24} className="mr-1" />후기 이벤트 교재비 할인 {promo ? <span className="font-body text-sm font-normal text-slate-500">· {Number(promo.cohort.slice(5))}월 {COURSES[promo.course].label} {promo.names.length}명 · {won(promo.amount)}</span> : null}</summary>
      {promo && promo.names.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2 text-sm">
          {promo.names.map((n) => { const a = used(n); return (
            <li key={n} className="rounded-full bg-sky-soft px-3 py-1 text-sky-ink">{a ? <Link href={`/admin/students/${a.id}`} className="font-bold underline underline-offset-2">{n}</Link> : <b>{n}</b>} · {a ? (a.status === "pending" ? "신청함 · 입금 전" : "할인받고 납부 완료") : "아직 신청 전"}</li>
          ); })}
        </ul>
      )}
      <CloseOnSubmitForm action={savePromo} className="mt-3 grid gap-3 sm:grid-cols-[9rem_8rem_8rem_1fr_auto] sm:items-end">
        <label><span className="label">수강 월</span><input type="month" name="cohort" defaultValue={cohort} required className="input" /></label>
        <label><span className="label">반</span><select name="course" defaultValue={promo?.course ?? "start"} className="input">{(Object.keys(COURSES) as CourseId[]).map((c) => <option key={c} value={c}>{COURSES[c].label}</option>)}</select></label>
        <label><span className="label">할인 금액</span><input type="number" name="amount" min={1000} max={10000} step={1000} defaultValue={promo?.amount ?? PROMO_AMOUNT} required className="input" /></label>
        <label><span className="label">학생 이름 (쉼표로 구분)</span><input name="names" defaultValue={promo?.names.join(", ") ?? ""} className="input" placeholder="홍길동, 김벨라" /></label>
        <button className="btn !py-3">저장</button>
      </CloseOnSubmitForm>
      <p className="mt-2 text-xs text-slate-500">수강증 이름과 똑같이 적어 주세요. 한 사람당 그 달에 한 번만 적용돼요. 이미 신청한 학생의 금액은 바뀌지 않아요.</p>
    </details>
  );
}
