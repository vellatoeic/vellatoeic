"use server";

// 관리 [특강 관리]: 네이버 후기 쓰는 곳 주소 저장(비우면 버튼 없이 검색 안내만). 네이버 주소가 아니면 저장하지 않아요.
// app/specialReviewActions.ts에 두지 않는 까닭: 그 파일은 글자 읽기 엔진을 불러와서, 관리 화면(서버 컴포넌트)이 맨 위에서 불러오면 Vercel 빌드가 깨져요(2026-12-16 배포 실패 2번).
import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/auth";
import { setSetting } from "@/lib/db";
import { REVIEW_URL_KEY, reviewLink } from "@/lib/specialReview";

export async function saveReviewUrl(fd: FormData) {
  if (!(await isAdmin())) return;
  const raw = String(fd.get("review_url") ?? "").trim();
  if (!raw) await setSetting(REVIEW_URL_KEY, "");
  else if (reviewLink(raw)) await setSetting(REVIEW_URL_KEY, reviewLink(raw));
  revalidatePath("/admin/special");
  revalidatePath("/special");
}
