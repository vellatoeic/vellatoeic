import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { isAdmin, setOAuthState, takeRelogin } from "@/lib/auth";
import { youtubeAuthorizeUrl, youtubeReady } from "@/lib/youtubeLive";
import { authorizeUrl, randomToken } from "@/lib/socialAuth";
import { isAdminOAuth, isProvider, readyProviders, safeNext } from "@/lib/socialLogin";
import { loginSetup } from "@/lib/socialServer";

export const dynamic = "force-dynamic";

// [구글로 로그인] · [카카오로 로그인]: 확인값을 쿠키에 적어 두고 구글·카카오 로그인 화면으로 보내요
export async function GET(req: NextRequest, ctx: { params: Promise<{ provider: string }> }) {
  const { provider } = await ctx.params;
  const q = req.nextUrl.searchParams;
  // 관리자 로그인·관리자 계정 등록은 학생 로그인 방식과 상관없이 키가 있는 로그인이면 돼요
  const admin = q.get("admin");
  // 유튜브 방송 자동 연결 (2026-12-22): 관리자로 들어온 상태에서만 · 구글만 · 유튜브 읽기 전용 허용 화면으로
  if (admin === "yt") {
    if (provider !== "google" || !youtubeReady() || !(await isAdmin())) redirect("/admin/lectures");
    const state = randomToken(), verifier = randomToken(32);
    await setOAuthState({ p: "google", s: state, v: verifier, n: "/admin/lectures", a: "yt" });
    redirect(youtubeAuthorizeUrl(req.nextUrl.origin, state, verifier));
  }
  const next = isAdminOAuth(admin) ? "/admin" : safeNext(q.get("next"));
  const providers = isAdminOAuth(admin) ? readyProviders() : (await loginSetup()).providers;
  if (!isProvider(provider) || !providers.includes(provider)) redirect(next);
  const state = randomToken(), verifier = randomToken(32);
  await setOAuthState({ p: provider, s: state, v: verifier, n: next, l: q.get("link") === "1", ...(isAdminOAuth(admin) ? { a: admin } : {}) });
  const relogin = (await takeRelogin()) && !/KAKAOTALK/i.test(req.headers.get("user-agent") ?? "");
  redirect(authorizeUrl(provider, req.nextUrl.origin, state, verifier, relogin));
}
