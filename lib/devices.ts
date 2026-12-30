// 한 계정을 몇 대에서 쓰는지 (2026-12-30 Vella: 한 계정에 기기 2대까지). 계산만 해요 · 테스트 tests/devices.test.ts
// 3대째에서 열면 창이 떠요 → [다른 기기 로그아웃하고 여기서 보기]를 누르면 가장 오래 안 쓴 기기가 자동으로 로그아웃돼요 (쌤에게는 안 알려요).
// 아이폰은 사파리 · 카톡 안 · 홈 화면 앱이 서로 다른 기기처럼 보여서 한 대로 묶어 세요.
export const DEVICE_MAX = 2;
export const DEVICE_DAYS = 14; // 최근 14일 안에 쓴 기기만 세요
export type DeviceRow = { student_no: string; device_id: string; os: string; via: string; last_seen_at: string; revoked_at?: string | null }; // revoked_at = 다른 기기에서 로그아웃시킨 시각
export const DEVICE_COOKIE = "vella_device";
export const DEVICE_CHECK = "vella_devcheck"; // 새로 로그인하면 붙는 표시: 오늘 이미 적었어도 다시 세요

export function deviceOs(ua: string): string {
  if (/iPhone/i.test(ua)) return "아이폰";
  if (/iPad/i.test(ua)) return "아이패드";
  if (/Android/i.test(ua)) return /Mobile/i.test(ua) ? "안드로이드폰" : "안드로이드 태블릿";
  if (/Macintosh/i.test(ua)) return "맥"; // 아이패드도 '맥'으로 보일 수 있어요
  if (/Windows/i.test(ua)) return "윈도우";
  return "기타";
}
export function deviceVia(ua: string, app: boolean): string {
  if (app) return "앱";
  if (/KAKAOTALK/i.test(ua)) return "카톡";
  if (/Instagram|FBAN|FBAV|NAVER\(inapp/i.test(ua)) return "다른 앱";
  if (/SamsungBrowser/i.test(ua)) return "삼성 인터넷";
  if (/Whale/i.test(ua)) return "웨일";
  if (/Edg/i.test(ua)) return "엣지";
  if (/CriOS|Chrome/i.test(ua)) return "크롬";
  return "브라우저";
}
// 기기 수: 같은 종류(예: 아이폰)의 사파리·카톡·앱은 한 대로 봐요. 같은 종류에서 같은 방법으로 두 번 잡히면 두 대.
export function countDevices(rows: Pick<DeviceRow, "device_id" | "os" | "via" | "last_seen_at" | "revoked_at">[], nowMs: number): { count: number; label: string } {
  const recent = rows.filter((r) => !r.revoked_at && nowMs - Date.parse(r.last_seen_at) < DEVICE_DAYS * 86400000);
  const byOs = new Map<string, Map<string, Set<string>>>();
  for (const r of recent) {
    const v = byOs.get(r.os) ?? byOs.set(r.os, new Map()).get(r.os)!;
    (v.get(r.via) ?? v.set(r.via, new Set()).get(r.via)!).add(r.device_id);
  }
  const parts = [...byOs].map(([os, v]) => ({ os, n: Math.max(...[...v.values()].map((s) => s.size)) }));
  return { count: parts.reduce((n, p) => n + p.n, 0), label: parts.map((p) => (p.n > 1 ? `${p.os} ${p.n}대` : p.os)).join(" · ") };
}
// 이 기기를 남기고 2대가 될 때까지 로그아웃할 기기 (가장 오래 안 쓴 것부터, 2대 안에 들면 굳이 로그아웃하지 않아요)
export function devicesToLogout(rows: DeviceRow[], keepId: string, nowMs: number): string[] {
  const live = rows.filter((r) => !r.revoked_at);
  const old = live.filter((r) => r.device_id !== keepId).sort((a, b) => a.last_seen_at.localeCompare(b.last_seen_at));
  const over = (out: string[]) => countDevices(live.filter((r) => !out.includes(r.device_id)), nowMs).count > DEVICE_MAX;
  let out: string[] = [];
  for (const r of old) { if (!over(out)) break; out.push(r.device_id); }
  for (const id of [...out].reverse()) { const less = out.filter((x) => x !== id); if (!over(less)) out = less; }
  return out;
}
