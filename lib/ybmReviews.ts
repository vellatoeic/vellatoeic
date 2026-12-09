import { safe } from "./safe";
import { BRAND, REVIEWS, type Review } from "./homeContent";

// ── YBM 강좌 페이지의 실시간 수강후기 그대로 가져오기 (2026-12-09 Vella) ──
// YBM 페이지가 [더 보기]에 쓰는 목록 주소에서 최신 20건을 읽어, 아쉬운 말이 들어간 후기를 뺀 앞 10건을 보여줘요(글은 고치지 않고 그대로 · 이름은 YBM이 가린 그대로 · 사진은 안 가져와요).
// 2026-12-09 Vella: 부정적이거나 아쉬운 부분은 빼기 → 문장만 잘라 내면 원문을 고친 것이 되니 그 후기를 통째로 빼요(NEGATIVE 낱말 · 꼭 빼고 싶은 후기는 HIDE에 YBM 후기 번호 prSeq).
// 6시간에 한 번만 새로 읽고(Next fetch 캐시), 못 읽거나 3초를 넘기면 예전 소개 자료 후기(REVIEWS)를 보여줘요 — 첫 화면은 멈추지 않아요.
const more = (page: number, before: number) => `${BRAND.courseUrl}/review/more?pageNo=${page}&star=0&reviewLecCode=0&prSeq=${before}`;
const SHOW = 10;
const HIDE: number[] = []; // 낱말로 안 걸러지는 후기를 직접 뺄 때: YBM 후기 번호
// 아쉬운 점·불만·바라는 점에 흔히 쓰는 말. 좋은 후기가 조금 같이 빠져도 괜찮아요(후기는 많아요).
const NEGATIVE = /차갑|차가[운웠]|무섭|무서[운웠]|불편|별로|실망|단점|불친절|다만|하지만|그러나|아쉬[웠운움]|아쉽|빠르게 느껴|너무 빠[르른]|빨라서|벅찼|버거|어려웠|말 걸기|좋겠다는|으면 좋겠|면 더 좋|개선|비싸|시끄|좁[아았은]|힘들었|힘듬|힘듦|못 따라|따라가기 [힘어]/;
export const isNegative = (text: string) => NEGATIVE.test(text);
const ONSITE = "1404811"; // YBM 구분: 어학원(현장) · 그 외는 불라방

type Raw = { prSeq?: unknown; shortReview?: unknown; detailReview?: unknown; kname?: unknown; regDate?: unknown; langBgName?: unknown; lecCode?: unknown };
export type YbmReviews = { reviews: Review[]; total: number | null; live: boolean };

// YBM은 글을 HTML로 내려줘요(예: '&lt'). 태그는 지우고 글자만 되돌려요.
export function plain(v: unknown): string {
  return String(v ?? "")
    .replace(/<br\s*\/?>/gi, "\n").replace(/<[a-z/][^>]*>/gi, "")
    .replace(/&lt;?/g, "<").replace(/&gt;?/g, ">").replace(/&quot;?/g, '"').replace(/&#0?39;?/g, "'").replace(/&nbsp;?/g, " ").replace(/&amp;?/g, "&")
    .replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function toReviews(json: unknown): { reviews: Review[]; total: number | null; last: number | null } {
  const o = (json ?? {}) as { list?: unknown; cnt?: unknown; count?: unknown };
  const list = Array.isArray(o.list) ? (o.list as Raw[]) : [];
  const reviews = list.filter((r) => !HIDE.includes(Number(r.prSeq))).map((r) => {
    const body = plain(r.detailReview), title = plain(r.shortReview) || body.split("\n")[0].slice(0, 40);
    const who = [plain(r.kname), plain(r.langBgName), String(r.lecCode ?? "") === ONSITE ? "어학원" : "불라방", plain(r.regDate)].filter(Boolean).join(" · ");
    return { title, who, body };
  }).filter((r) => r.title && r.body && !isNegative(`${r.title} ${r.body}`));
  const n = Number(o.cnt ?? o.count);
  const last = Number(list[list.length - 1]?.prSeq);
  return { reviews, total: Number.isFinite(n) && n > 0 ? n : null, last: Number.isFinite(last) && last > 0 ? last : null };
}

export async function ybmReviews(): Promise<YbmReviews> {
  const fallback: YbmReviews = { reviews: REVIEWS, total: null, live: false };
  return safe("ybmReviews", async () => {
    const page = async (no: number, before: number) => {
      const res = await fetch(more(no, before), {
        headers: { "User-Agent": "Mozilla/5.0", "X-Requested-With": "XMLHttpRequest", Referer: BRAND.courseUrl, Accept: "application/json" },
        next: { revalidate: 60 * 60 * 6 },
      });
      if (!res.ok) throw new Error(`status ${res.status}`);
      return toReviews(JSON.parse(await res.text()));
    };
    const first = await page(1, 1000000);
    let reviews = first.reviews;
    // 걸러 내고 10건이 안 되면 다음 10건까지 (둘째 쪽을 못 읽어도 첫 쪽은 보여줘요)
    if (reviews.length < SHOW && first.last) reviews = [...reviews, ...(await page(2, first.last).catch(() => ({ reviews: [] as Review[] }))).reviews];
    return reviews.length >= 3 ? { reviews: reviews.slice(0, SHOW), total: first.total, live: true } : fallback;
  }, fallback, 4000);
}
