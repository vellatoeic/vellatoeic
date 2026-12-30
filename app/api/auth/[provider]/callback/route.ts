import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { boxOpen, boxSeal, isAdmin, takeOAuthState } from "@/lib/auth";
import { OAUTH_VIA_OLD, OLD_SITE_URL, SITE_URL } from "@/lib/config";
import { openBridge, packBridge } from "@/lib/oauthBridge";
import { connectYoutube } from "@/lib/youtubeLive";
import { fetchProfile } from "@/lib/socialAuth";
import { isProvider, safeNext } from "@/lib/socialLogin";
import { addAdminLogin, adminSignIn, socialSignIn } from "@/lib/socialServer";

export const dynamic = "force-dynamic";

// 구글·카카오 로그인 후 돌아오는 주소 (각 개발자 사이트에 등록한 리디렉션 URI)
export async function GET(req: NextRequest, ctx: { params: Promise<{ provider: string }> }) {
  const { provider } = await ctx.params;
  const q = req.nextUrl.searchParams;
  const st = await takeOAuthState();
  // 유튜브 방송 자동 연결에서 돌아온 경우: 관리자만 · 확인값이 맞을 때만 저장하고 [강의 관리]로
  if (st?.a === "yt") {
    const code = q.get("code");
    if (q.get("error") || provider !== "google" || !code || q.get("state") !== st.s || !(await isAdmin())) redirect("/admin/lectures?yt=cancel#yt");
    redirect(`/admin/lectures?yt=${await connectYoutube(req.nextUrl.origin, code, st.v)}#yt`);
  }
  // 새 주소에서 온 로그인을 옛 주소가 대신 다녀온 경우 (도메인 이사, lib/oauthBridge.ts): 결과를 암호화해 새 주소로 넘겨요
  if (st?.b && req.nextUrl.origin === OLD_SITE_URL) {
    const back = `${SITE_URL}/api/auth/${encodeURIComponent(provider)}/callback`;
    if (q.get("error")) redirect(`${back}?error=cancel`);
    const code = q.get("code");
    const good = isProvider(provider) && st.p === provider && !!code && q.get("state") === st.s;
    const profile = good ? await fetchProfile(provider, req.nextUrl.origin, code!, st.v) : null;
    redirect(profile ? `${back}?bridge=${boxSeal(packBridge(provider, profile, st.b))}` : `${back}?bridge=fail`);
  }
  const next = st?.a ? "/admin" : safeNext(st?.n);
  // 학생이 로그인 화면에서 [취소]를 누르면 원래 화면으로 조용히 돌아가요
  if (q.get("error")) redirect(next);
  // 횟수 제한은 두지 않아요: 수업 시작 때 801호 학생들이 같은 와이파이(같은 IP)로 한꺼번에 로그인해요.
  // 위조는 확인값(state·PKCE) 쿠키와 구글·카카오 쪽 확인으로 막아요.
  const code = q.get("code");
  const bridge = q.get("bridge");
  const ok = isProvider(provider) && !!st && st.p === provider && !!code && q.get("state") === st.s;
  // 옛 주소가 넘겨준 꾸러미: 이 브라우저(새 주소 쿠키)의 확인값과 묶여 있고 2분 안일 때만 받아요
  const profile = bridge
    ? (OAUTH_VIA_OLD && req.nextUrl.origin === SITE_URL && isProvider(provider) && st?.p === provider ? openBridge(boxOpen(bridge), provider, st.s) : null)
    : ok ? await fetchProfile(provider, req.nextUrl.origin, code!, st!.v) : null;
  if (!profile || !isProvider(provider)) redirect(`/login?e=fail&next=${encodeURIComponent(next)}`);
  if (st?.a === "add") redirect(await addAdminLogin(provider, profile));
  if (st?.a === "login") redirect(await adminSignIn(provider, profile));
  redirect(await socialSignIn(provider, profile, next, !!st?.l, !!st?.m));
}
