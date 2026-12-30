// 한 계정을 몇 대에서 쓰는지 (2026-12-30 Vella: 한 계정에 기기 2대까지). 계산만 해요 · 테스트 tests/devices.test.ts
// 막지는 않고 [학생 명단]에 '기기 n대'로 표시해요. 아이폰은 사파리 · 카톡 안 · 홈 화면 앱이 서로 다른 기기처럼 보여서 자동으로 막으면 본인도 막혀요.
export const DEVICE_MAX = 2;
export const DEVICE_DAYS = 14; // 최근 14일 안에 쓴 기기만 세요
export type DeviceRow = { student_no: string; device_id: string; os: string; via: string; last_seen_at: string };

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
  return "브라우저";
}
// 기기 수: 같은 종류(예: 아이폰)의 사파리·카톡·앱은 한 대로 봐요. 같은 종류에서 같은 방법으로 두 번 잡히면 두 대.
export function countDevices(rows: Pick<DeviceRow, "device_id" | "os" | "via" | "last_seen_at">[], nowMs: number): { count: number; label: string } {
  const recent = rows.filter((r) => nowMs - Date.parse(r.last_seen_at) < DEVICE_DAYS * 86400000);
  const byOs = new Map<string, Map<string, Set<string>>>();
  for (const r of recent) {
    const v = byOs.get(r.os) ?? byOs.set(r.os, new Map()).get(r.os)!;
    (v.get(r.via) ?? v.set(r.via, new Set()).get(r.via)!).add(r.device_id);
  }
  const parts = [...byOs].map(([os, v]) => ({ os, n: Math.max(...[...v.values()].map((s) => s.size)) }));
  return { count: parts.reduce((n, p) => n + p.n, 0), label: parts.map((p) => (p.n > 1 ? `${p.os} ${p.n}대` : p.os)).join(" · ") };
}
