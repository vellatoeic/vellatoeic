import { safe } from "./safe";
import { BRAND, REVIEWS, type Review } from "./homeContent";

// ── YBM 강좌 페이지의 실시간 수강후기 그대로 가져오기 (2026-12-09 Vella) ──
// YBM 페이지가 [더 보기]에 쓰는 목록 주소에서 최신 10건을 읽어요(글은 고치지 않고 그대로 · 이름은 YBM이 가린 그대로 · 사진은 안 가져와요).
// 6시간에 한 번만 새로 읽고(Next fetch 캐시), 못 읽거나 3초를 넘기면 예전 소개 자료 후기(REVIEWS)를 보여줘요 — 첫 화면은 멈추지 않아요.
const MORE = `${BRAND.courseUrl}/review/more?pageNo=1&star=0&reviewLecCode=0&prSeq=1000000`;
const ONSITE = "1404811"; // YBM 구분: 어학원(현장) · 그 외는 불라방

type Raw = { shortReview?: unknown; detailReview?: unknown; kname?: unknown; regDate?: unknown; langBgName?: unknown; lecCode?: unknown };
export type YbmReviews = { reviews: Review[]; total: number | null; live: boolean };

// YBM은 글을 HTML로 내려줘요(예: '&lt'). 태그는 지우고 글자만 되돌려요.
export function plain(v: unknown): string {
  return String(v ?? "")
    .replace(/<br\s*\/?>/gi, "\n").replace(/<[a-z/][^>]*>/gi, "")
    .replace(/&lt;?/g, "<").replace(/&gt;?/g, ">").replace(/&quot;?/g, '"').replace(/&#0?39;?/g, "'").replace(/&nbsp;?/g, " ").replace(/&amp;?/g, "&")
    .replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function toReviews(json: unknown): { reviews: Review[]; total: number | null } {
  const o = (json ?? {}) as { list?: unknown; cnt?: unknown; count?: unknown };
  const list = Array.isArray(o.list) ? (o.list as Raw[]) : [];
  const reviews = list.map((r) => {
    const body = plain(r.detailReview), title = plain(r.shortReview) || body.split("\n")[0].slice(0, 40);
    const who = [plain(r.kname), plain(r.langBgName), String(r.lecCode ?? "") === ONSITE ? "어학원" : "불라방", plain(r.regDate)].filter(Boolean).join(" · ");
    return { title, who, body };
  }).filter((r) => r.title && r.body);
  const n = Number(o.cnt ?? o.count);
  return { reviews, total: Number.isFinite(n) && n > 0 ? n : null };
}

export async function ybmReviews(): Promise<YbmReviews> {
  const fallback: YbmReviews = { reviews: REVIEWS, total: null, live: false };
  return safe("ybmReviews", async () => {
    const res = await fetch(MORE, {
      headers: { "User-Agent": "Mozilla/5.0", "X-Requested-With": "XMLHttpRequest", Referer: BRAND.courseUrl, Accept: "application/json" },
      next: { revalidate: 60 * 60 * 6 },
    });
    if (!res.ok) throw new Error(`status ${res.status}`);
    const got = toReviews(JSON.parse(await res.text()));
    return got.reviews.length >= 3 ? { ...got, live: true } : fallback;
  }, fallback, 3000);
}
