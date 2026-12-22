import "server-only";
import * as webpush from "web-push";
import { SITE_URL } from "./config";
import { addPushLog, addSecretIfAbsent, deletePushSubs, getSecret, listPushSubs, touchPushSubs, type PushSub } from "./db";

// ── 알림(웹 푸시 · 2026-12-22 Vella) ──
// 문자·카톡처럼 돈이 드는 서비스 없이, 학생 휴대폰 브라우저(홈 화면에 추가한 사이트)가 직접 받는 알림이에요.
// 보내는 열쇠(VAPID)는 처음 한 번 만들어 app_secrets에만 둬요(서버만 읽음 · 화면에는 공개 열쇠만).
// 관리자 비밀번호를 바꿔도 알림이 끊기지 않게, 이 열쇠는 비밀번호와 상관없이 저장해요.
const KEY = "push_vapid"; // '공개 열쇠|비밀 열쇠' 한 줄 (두 서버가 동시에 만들어도 먼저 넣은 한 쌍만 남아요)
let keys: { publicKey: string; privateKey: string } | null = null;
async function vapid() {
  if (keys) return keys;
  let raw = await getSecret(KEY);
  if (!raw) {
    const made = webpush.generateVAPIDKeys();
    await addSecretIfAbsent(KEY, `${made.publicKey}|${made.privateKey}`);
    raw = await getSecret(KEY);
  }
  const [publicKey, privateKey] = raw.split("|");
  if (!publicKey || !privateKey) throw new Error("push keys");
  keys = { publicKey, privateKey };
  return keys;
}
export const pushPublicKey = async () => (await vapid()).publicKey;

export type PushPayload = { title: string; body: string; url: string; tag?: string };

// 기기들에 보내기 (한 번에 25개씩). 없어진 기기(404·410)는 목록에서 지워요. 돌려주는 값 = 성공한 기기 수
export async function sendPush(subs: PushSub[], payload: PushPayload): Promise<number> {
  if (subs.length === 0) return 0;
  const k = await vapid();
  const data = JSON.stringify(payload);
  const gone: string[] = [], okList: string[] = [];
  for (let i = 0; i < subs.length; i += 25) {
    await Promise.all(subs.slice(i, i + 25).map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, data, {
          vapidDetails: { subject: SITE_URL, publicKey: k.publicKey, privateKey: k.privateKey }, TTL: 3600, urgency: "high", timeout: 8000,
        });
        okList.push(s.endpoint);
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) gone.push(s.endpoint);
      }
    }));
  }
  await deletePushSubs(gone).catch(() => null);
  await touchPushSubs(okList).catch(() => null);
  return okList.length;
}

// 학생(개인번호)들과 쌤 기기에 보내고 기록을 남겨요. students = 알림을 받은 학생 수(기기 여러 대여도 한 명)
export async function pushTo(who: { nos?: string[]; admins?: boolean }, payload: PushPayload, log: { kind: string; target: string }) {
  const all = await listPushSubs();
  const nos = new Set(who.nos ?? []);
  const subs = all.filter((s) => (who.admins && s.is_admin) || (!!s.student_no && nos.has(s.student_no)));
  const reach = new Set(subs.filter((s) => s.student_no && nos.has(s.student_no)).map((s) => s.student_no)).size;
  const ok = await sendPush(subs, payload);
  await addPushLog({ kind: log.kind, title: payload.title, body: payload.body, url: payload.url, target: nos.size ? `${log.target} · 대상 ${nos.size}명 중 알림 켠 ${reach}명` : log.target, total: subs.length, ok }).catch(() => null);
  return { devices: subs.length, ok, reach };
}
