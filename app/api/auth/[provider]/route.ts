import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { isAdmin, setOAuthState, takeRelogin } from "@/lib/auth";
import { OAUTH_VIA_OLD, OLD_SITE_URL, SITE_URL } from "@/lib/config";
import { bridgeStart } from "@/lib/oauthBridge";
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
  const origin = req.nextUrl.origin;
  // 도메인 이사 (lib/oauthBridge.ts): 옛 주소에서 시작한 로그인
  const plan = bridgeStart(origin, OAUTH_VIA_OLD, q.get("bridge"), isProvider(provider) && readyProviders().includes(provider));
  if (plan === "relay" && isProvider(provider)) {
    // 새 주소가 보낸 로그인: 옛 주소(이미 등록된 돌아오는 주소)로 카카오·구글에 다녀와요
    const state = randomToken(), verifier = randomToken(32);
    await setOAuthState({ p: provider, s: state, v: verifier, n: "/", b: q.get("bridge")! });
    redirect(authorizeUrl(provider, origin, state, verifier, q.get("relogin") === "1"));
  }
  // 옛 주소에서 그냥 시작했으면 새 주소에서 다시 시작해요 (로그인 쿠키는 새 주소에 있어야 해요)
  if (plan === "to-new" || plan === "relay") redirect(`${SITE_URL}/api/auth/${encodeURIComponent(provider)}${req.nextUrl.search}`);
  const next = isAdminOAuth(admin) ? "/admin" : safeNext(q.get("next"));
  const providers = isAdminOAuth(admin) ? readyProviders() : (await loginSetup()).providers;
  if (!isProvider(provider) || !providers.includes(provider)) redirect(next);
  const state = randomToken(), verifier = randomToken(32);
  await setOAuthState({ p: provider, s: state, v: verifier, n: next, l: q.get("link") === "1", m: q.get("merge") === "1", ...(isAdminOAuth(admin) ? { a: admin } : {}) });
  const relogin = (await takeRelogin()) && !/KAKAOTALK/i.test(req.headers.get("user-agent") ?? "");
  // 새 주소인데 콘솔에 새 주소를 아직 등록하지 않았으면 옛 주소를 거쳐요 (확인값은 새 주소 쿠키에 남겨 두고 돌아올 때 맞춰 봐요)
  if (plan === "via-old") redirect(`${OLD_SITE_URL}/api/auth/${provider}?bridge=${state}${relogin ? "&relogin=1" : ""}`);
  redirect(authorizeUrl(provider, origin, state, verifier, relogin));
}
