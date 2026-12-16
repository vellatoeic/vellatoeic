"use server";

// 2회차 특강: 수강생이 네이버 후기 캡처를 올리면 글자를 읽어 판정하고, 통과하면 그 특강 신청이 열려요.
// 통과한 캡처는 줄여서(가로 900px) 비공개 보관함에 두고 쌤이 [특강 관리]에서 봐요 · 특강 3일 뒤 자동 삭제(2026-12-15 Vella). 글자 읽기는 수강증과 같은 엔진·월 상한(lib/receipt/usage.ts)을 써요.
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { canWatch } from "@/lib/access";
import { getSpecialLecture, reviewHashOwners, saveReviewImage, saveReviewPass } from "@/lib/db";
import { safe } from "@/lib/safe";
import { allow } from "@/lib/rateLimit";
import { ocrReceiptText } from "@/lib/receipt/server";
import { ocrAllowed } from "@/lib/receipt/usage";
import { judgeNaverReview } from "@/lib/specialReview";
import { activeStudentApps } from "@/lib/student";

export type ReviewResult = { ok: boolean; message: string };
const TYPES = ["image/jpeg", "image/png", "image/webp"];

export async function submitSpecialReview(fd: FormData): Promise<ReviewResult> {
  const event = await getSpecialLecture(String(fd.get("event_id") ?? ""));
  if (!event || event.published === false || !event.review_required) return { ok: false, message: "후기가 필요한 특강이 아니에요." };
  const { apps } = await activeStudentApps();
  const mine = apps.filter((a) => a.cohort === event.event_date.slice(0, 7) && canWatch(a));
  if (mine.length === 0) return { ok: false, message: "로그인 후 이용해 주세요. 이 달 수강생만 후기를 올릴 수 있어요." };
  const file = fd.get("review");
  if (!(file instanceof File) || file.size === 0 || !TYPES.includes(file.type)) return { ok: false, message: "후기 화면을 캡처한 사진(JPG·PNG)을 올려 주세요." };
  if (file.size > 4 * 1024 * 1024) return { ok: false, message: "사진이 너무 커요. 화면 캡처로 올려 주세요." };
  const ip = ((await headers()).get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  if (!allow(`review:${ip}`, 6, 10 * 60 * 1000)) return { ok: false, message: "잠시 뒤(10분) 다시 올려 주세요." };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const hash = createHash("sha256").update(bytes).digest("hex");
  const owners = await reviewHashOwners(hash);
  if (owners.some((id) => !apps.some((a) => a.id === id))) return { ok: false, message: "다른 학생이 이미 올린 캡처예요. 내가 쓴 후기를 직접 캡처해 주세요." };

  const allowed = await ocrAllowed();
  if (!allowed.ok) return { ok: false, message: "지금은 후기를 자동으로 확인할 수 없어요. 카톡 채널로 후기 캡처를 보내 주시면 선생님이 열어 드려요." };
  const out = await ocrReceiptText(bytes, file.type);
  if (!out.ok) return { ok: false, message: "캡처를 읽지 못했어요. 후기 화면이 또렷하게 보이도록 다시 올려 주세요." };
  const verdict = judgeNaverReview(out.text);
  if (!verdict.ok) return { ok: false, message: verdict.reason };
  // 쌤이 볼 사본 (실패해도 신청은 열려요)
  const image_path = await safe("review.image", async () => {
    const sharp = (await import("sharp")).default;
    const small = await sharp(Buffer.from(bytes)).rotate().resize({ width: 900, height: 2400, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 78 }).toBuffer();
    return saveReviewImage(event.id, mine[0].id, small);
  }, null as string | null);
  await saveReviewPass({ special_lecture_id: event.id, application_id: mine[0].id, image_hash: hash, via: "ocr", image_path });
  revalidatePath("/special");
  return { ok: true, message: "후기 고마워요! 이제 무료 특강을 신청할 수 있어요." };
}

// 관리 [특강 관리]: 네이버 후기 쓰는 곳 주소 저장(비우면 버튼 없이 검색 안내만). 네이버 주소가 아니면 저장하지 않아요.
export async function saveReviewUrl(fd: FormData) {
  const { isAdmin } = await import("@/lib/auth");
  if (!(await isAdmin())) return;
  const { setSetting } = await import("@/lib/db");
  const { REVIEW_URL_KEY, reviewLink } = await import("@/lib/specialReview");
  const raw = String(fd.get("review_url") ?? "").trim();
  if (!raw) await setSetting(REVIEW_URL_KEY, "");
  else if (reviewLink(raw)) await setSetting(REVIEW_URL_KEY, reviewLink(raw));
  revalidatePath("/admin/special");
  revalidatePath("/special");
}
