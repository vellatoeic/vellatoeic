// ── 새 도메인 로그인 다리 (2026-12-23 도메인 이사: vellatoeic.vercel.app → www.vellatoeic.com) ──
// 카카오·구글은 개발자 콘솔에 등록한 '돌아오는 주소'로만 로그인시켜 줘요. 새 도메인 주소를 콘솔에 추가하기 전까지는
// (config OAUTH_VIA_OLD = true) 새 주소에서 누른 로그인을 옛 주소(이미 등록된 주소)로 다녀오게 해요:
//   새 주소 [로그인] → 옛 주소 /api/auth/{p}?bridge=확인값 → 카카오·구글 → 옛 주소 callback
//   → 암호화한 꾸러미(2분 · 새 주소 쿠키의 확인값과 묶임)를 들고 새 주소 callback → 새 주소에서 로그인 완료
// 꾸러미는 서버 열쇠로 암호화(lib/auth boxSeal)해서 주소창에 계정 정보가 보이지 않고, 확인값이 다른 브라우저에서는 못 써요.
import type { Profile } from "./socialAuth";
import { OLD_SITE_URL, SITE_URL } from "./config";

export const BRIDGE_MS = 2 * 60 * 1000;
// 새 주소 쿠키의 확인값(randomToken) 모양만 받아요
export const isBridgeId = (v: string | null | undefined): v is string => typeof v === "string" && /^[A-Za-z0-9_-]{20,80}$/.test(v);

export function packBridge(p: string, profile: Profile, b: string, now = Date.now()): string {
  return JSON.stringify({ p, b, t: now, sub: profile.sub, email: profile.email, nickname: profile.nickname, photo: profile.photo ?? null });
}

// 꾸러미 확인: 같은 로그인 종류 · 새 주소 쿠키의 확인값과 같음 · 2분 안. 하나라도 어긋나면 null (로그인 실패로 처리)
export function openBridge(plain: string | null, p: string, state: string | undefined, now = Date.now()): Profile | null {
  if (!plain || !state) return null;
  try {
    const o = JSON.parse(plain) as { p?: unknown; b?: unknown; t?: unknown; sub?: unknown; email?: unknown; nickname?: unknown; photo?: unknown };
    if (o.p !== p || o.b !== state || typeof o.t !== "number" || now - o.t < 0 || now - o.t >= BRIDGE_MS) return null;
    if (typeof o.sub !== "string" || !o.sub) return null;
    const str = (v: unknown) => (typeof v === "string" ? v : null);
    return { sub: o.sub, email: str(o.email), nickname: str(o.nickname), photo: str(o.photo) };
  } catch {
    return null;
  }
}

// 로그인 시작 주소(/api/auth/{p})에서 어디로 보낼지 (origin = 지금 접속한 주소)
//   relay   = 옛 주소 + 새 주소가 보낸 확인값 → 옛 주소로 카카오·구글에 다녀와요
//   to-new  = 옛 주소에서 그냥 시작 → 새 주소에서 다시 시작 (로그인 쿠키는 새 주소에 있어야 해요)
//   via-old = 새 주소인데 콘솔 등록 전 → 옛 주소를 거쳐요
//   direct  = 평소대로 (콘솔 등록 뒤의 새 주소 · 미리보기 주소 · 내 컴퓨터)
export type BridgeStart = "relay" | "to-new" | "via-old" | "direct";
export function bridgeStart(origin: string, viaOld: boolean, bridge: string | null, ready: boolean): BridgeStart {
  if (origin === OLD_SITE_URL) return viaOld && isBridgeId(bridge) && ready ? "relay" : "to-new";
  return viaOld && origin === SITE_URL ? "via-old" : "direct";
}
