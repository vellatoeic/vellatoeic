// ── 교재비 할인 (후기 이벤트 · 2026-12-30 Vella) ──
// 관리 [신청 관리] 맨 아래 '후기 이벤트 교재비 할인'에서 수강 월·반·금액·이름을 정해요 (settings book_promo, 이름은 코드에 쓰지 않아요).
// 할인 금액은 신청서에 따로 저장(applications.discount, SQL 144)하고 amount는 할인된 최종 금액이에요.
import { BOOK_PRICE, COURSES, SHIPPING_FEE, type CourseId } from "./config";
import { sameName } from "./bankSms";

export const PROMO_KEY = "book_promo";
export const PROMO_AMOUNT = 5000;
export type BookPromo = { cohort: string; course: CourseId; amount: number; names: string[] };

export const promoNames = (raw: string) => [...new Set(raw.split(/[\s,·、]+/).map((x) => x.trim()).filter((x) => /^[가-힣a-zA-Z]{2,20}$/.test(x)))].slice(0, 100);
export const promoAmountOk = (n: number) => Number.isInteger(n) && n >= 1000 && n <= BOOK_PRICE;

export function parsePromo(raw: string): BookPromo | null {
  try {
    const p = JSON.parse(raw) as BookPromo;
    if (!/^\d{4}-\d{2}$/.test(p.cohort) || !Object.hasOwn(COURSES, p.course) || !promoAmountOk(p.amount) || !Array.isArray(p.names)) return null;
    return { cohort: p.cohort, course: p.course, amount: p.amount, names: p.names.filter((x) => typeof x === "string") };
  } catch { return null; }
}

const key = (s: string) => s.replace(/\s+/g, "");
/** 이 신청의 할인 금액 (대상이 아니면 0). used = 같은 달에 이미 할인받은 유효한 신청이 있음 → 한 번만 */
export function promoFor(p: BookPromo | null, a: { name: string; cohort: string; course: string }, used = false): number {
  if (!p || used || a.cohort !== p.cohort || a.course !== p.course || !key(a.name)) return 0;
  return p.names.some((n) => key(n) === key(a.name)) ? p.amount : 0;
}

/** 신청서보다 먼저 온 입금: 할인 대상 이름이고 할인된 교재비로 가능한 금액인지 (교재 1~4권 ± 택배비 − 할인) */
export function isPromoDeposit(p: BookPromo | null, d: { name: string; amount: number }): boolean {
  if (!p || !p.names.some((n) => sameName(n, d.name))) return false;
  return [1, 2, 3, 4].some((n) => d.amount === n * BOOK_PRICE - p.amount || d.amount === n * BOOK_PRICE + SHIPPING_FEE - p.amount);
}
