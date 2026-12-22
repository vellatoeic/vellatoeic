import "server-only";
import { createHash } from "crypto";
import { boxOpen, boxSeal } from "./auth";
import { lectureDay } from "./access";
import { addLecture, claimSecretTick, getSecret, listLectures, setSecret } from "./db";
import { classCohortNow } from "./classCohort";
import { scheduleDays } from "./classCalendar";
import { boardRows, sessionNo, targetsOf } from "./lectureBoard";
import { currentWindow, kstHHMM, planAuto, type Cast } from "./liveAuto";
import { callbackUrl } from "./socialAuth";
import { todayKST } from "./config";
import { safe } from "./safe";

// ── 유튜브 방송 자동 연결 (2026-12-22 Vella: 방송을 켜면 사이트가 링크를 따서 자동으로 올리기) ──
// 구글 로그인과 같은 키(GOOGLE_CLIENT_ID · GOOGLE_CLIENT_SECRET)로 Vella의 유튜브 채널을 '읽기 전용'으로 한 번 연결해요.
// 연결 정보(refresh token)는 암호화해서 app_secrets에만 두고, 화면·기록·오류 어디에도 값을 내보내지 않아요.
// 크론이 없어서(Vercel 무료), 수업 시간에 학생·관리자가 강의실·강의 관리를 열 때 25초에 한 번만 유튜브를 확인해요.
const SCOPE = "https://www.googleapis.com/auth/youtube.readonly";
const CONN = "yt_conn", TICK = "yt_tick", TICK_DONE = "yt_tick_done", LAST = "yt_last";

export const youtubeReady = () => !!process.env.GOOGLE_CLIENT_ID && !!process.env.GOOGLE_CLIENT_SECRET;

export function youtubeAuthorizeUrl(origin: string, state: string, verifier: string): string {
  const q = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID ?? "",
    redirect_uri: callbackUrl(origin, "google"),
    response_type: "code",
    scope: SCOPE,
    state,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
    access_type: "offline", // 다시 로그인하지 않아도 계속 확인할 수 있게
    prompt: "consent select_account",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

type Conn = { refresh: string; channelId: string | null; channel: string | null; at: string };
const post = (url: string, body: URLSearchParams) =>
  fetch(url, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body, cache: "no-store", signal: AbortSignal.timeout(6000) });
const api = (path: string, token: string) =>
  fetch(`https://youtube.googleapis.com/youtube/v3/${path}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(6000) });

async function readConn(): Promise<Conn | null> {
  const raw = await getSecret(CONN);
  const plain = raw ? boxOpen(raw) : null;
  if (!plain) return null;
  try { const c = JSON.parse(plain) as Conn; return c.refresh ? c : null; } catch { return null; }
}

// 돌아온 code로 연결 저장. 결과: ok · no_refresh(이미 허용한 적이 있어 토큰을 안 줌) · no_channel · fail
export async function connectYoutube(origin: string, code: string, verifier: string): Promise<"ok" | "no_refresh" | "no_channel" | "fail"> {
  try {
    const res = await post("https://oauth2.googleapis.com/token", new URLSearchParams({
      code, client_id: process.env.GOOGLE_CLIENT_ID ?? "", client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      redirect_uri: callbackUrl(origin, "google"), grant_type: "authorization_code", code_verifier: verifier,
    }));
    if (!res.ok) { console.error(`youtube connect: token ${res.status}`); return "fail"; }
    const j = (await res.json()) as { refresh_token?: unknown; access_token?: unknown; scope?: unknown };
    if (typeof j.access_token !== "string") return "fail";
    if (typeof j.refresh_token !== "string") return "no_refresh";
    const ch = await api("channels?part=snippet&mine=true", j.access_token);
    if (!ch.ok) { console.error(`youtube connect: channels ${ch.status}`); return "fail"; }
    const c = ((await ch.json()) as { items?: { id?: string; snippet?: { title?: string } }[] }).items?.[0];
    if (!c?.id) return "no_channel";
    const conn: Conn = { refresh: j.refresh_token, channelId: c.id, channel: c.snippet?.title ?? null, at: new Date().toISOString() };
    await setSecret(CONN, boxSeal(JSON.stringify(conn)));
    await setSecret(LAST, "");
    token = null; noConnUntil = 0; localNext = 0;
    return "ok";
  } catch (e) {
    console.error(`youtube connect: ${e instanceof Error ? e.name : "error"}`);
    return "fail";
  }
}

export async function disconnectYoutube() {
  const conn = await readConn();
  await setSecret(CONN, "");
  await setSecret(LAST, "");
  token = null;
  if (conn) await post("https://oauth2.googleapis.com/revoke", new URLSearchParams({ token: conn.refresh })).catch(() => null); // 구글 쪽 허용도 함께 끊어요 (실패해도 사이트 쪽은 끊김)
}

export type YoutubeStatus = { ready: boolean; connected: boolean; channel: string | null; since: string | null; checkedAt: string | null; last: { at: string; error?: string; added?: string[]; live?: number } | null };
export async function youtubeStatus(): Promise<YoutubeStatus> {
  const conn = await readConn();
  let last: YoutubeStatus["last"] = null;
  try { const raw = await getSecret(LAST); last = raw ? JSON.parse(raw) : null; } catch { last = null; }
  return { ready: youtubeReady(), connected: !!conn, channel: conn?.channel ?? null, since: conn?.at ?? null, checkedAt: (await getSecret(TICK)) || null, last };
}

let localNext = 0, noConnUntil = 0;
// 접근 토큰은 서버 메모리에만 잠깐 (1시간짜리 · 만료 1분 전까지)
let token: { value: string; until: number } | null = null;
async function accessToken(conn: Conn): Promise<string | "reconnect" | null> {
  if (token && token.until > Date.now()) return token.value;
  const res = await post("https://oauth2.googleapis.com/token", new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID ?? "", client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "", refresh_token: conn.refresh, grant_type: "refresh_token",
  }));
  if (res.status === 400 || res.status === 401) return "reconnect"; // 허용이 풀렸어요 (구글 계정에서 끊음 · 7일 만료 등)
  if (!res.ok) return null;
  const j = (await res.json()) as { access_token?: unknown; expires_in?: unknown };
  if (typeof j.access_token !== "string") return null;
  token = { value: j.access_token, until: Date.now() + (Number(j.expires_in) || 3600) * 1000 - 60000 };
  return token.value;
}

async function broadcasts(tok: string, status: "active" | "completed"): Promise<Cast[] | number> {
  const res = await api(`liveBroadcasts?part=id,snippet,status&broadcastStatus=${status}&broadcastType=all&maxResults=${status === "active" ? 5 : 10}`, tok);
  if (!res.ok) return res.status;
  const items = ((await res.json()) as { items?: { id?: string; snippet?: { actualStartTime?: string }; status?: { privacyStatus?: string } }[] }).items ?? [];
  return items.flatMap((x) => (x.id && x.snippet?.actualStartTime ? [{ id: x.id, start: x.snippet.actualStartTime, privacy: x.status?.privacyStatus ?? "" }] : []));
}

// 지금 켜진 방송을 확인해 오늘 수업 칸에 올려요. force = 관리 화면 [지금 확인] (시간·간격과 상관없이)
// 돌려주는 값: 새로 올린 강의 제목들 (없으면 빈 목록)
export async function syncLive(force = false): Promise<string[]> {
  if (!youtubeReady()) return [];
  const now = new Date();
  // 이 서버에서 방금 확인했거나, 수업 시간이 아니거나, 연결이 없는 것을 방금 봤으면 아무것도 읽지 않아요 (학생이 한꺼번에 들어와도 가볍게)
  if (!force && (now.getTime() < localNext || now.getTime() < noConnUntil)) return [];
  const today = todayKST();
  const cohort = await classCohortNow(today);
  const [startDays, solveDays] = await Promise.all([scheduleDays(cohort, "start-all"), scheduleDays(cohort, "solve-all")]);
  if (!startDays.includes(today) && !solveDays.includes(today)) { localNext = now.getTime() + 60000; return []; } // 수업 없는 날 (특강 방송은 올리지 않아요)
  const rows = boardRows(cohort);
  const todays = (await listLectures(cohort)).filter((l) => lectureDay(l) === today);
  const win = currentWindow(rows, kstHHMM(now.toISOString()), todays);
  if (!win && !force) { localNext = now.getTime() + 60000; return []; }
  // 아직 안 올라온 수업이면 25초, 이미 올라왔으면 2분에 한 번 (수업 중 방송을 다시 켠 경우를 잡으려고)
  const gap = win && !win.registered ? 25000 : 120000;
  localNext = now.getTime() + gap / 2;
  const conn = await readConn();
  if (!conn) { noConnUntil = now.getTime() + 60000; return []; }
  if (!(await claimSecretTick(TICK, new Date(now.getTime() - gap).toISOString(), now.toISOString())) && !force) return [];
  const fail = async (error: string) => { await setSecret(LAST, JSON.stringify({ at: now.toISOString(), error })); return [] as string[]; };
  const tok = await accessToken(conn);
  if (tok === "reconnect") return fail("reconnect");
  if (!tok) return fail("token");
  const live = await broadcasts(tok, "active");
  if (typeof live === "number") return fail(live === 403 ? "quota_or_api" : `api_${live}`);
  // 끝난 방송도 10분에 한 번 훑어, 수업 중에 아무도 사이트를 안 열어 빠진 방송을 채워요
  const sweep = force || (await claimSecretTick(TICK_DONE, new Date(now.getTime() - 600000).toISOString(), now.toISOString()));
  const done = sweep ? await broadcasts(tok, "completed") : [];
  const casts: Cast[] = [...(typeof done === "number" ? [] : done), ...live];
  const plan = planAuto(rows, casts, today, todays, (row) => sessionNo(row.courses.includes("start") ? startDays : solveDays, today));
  const added: string[] = [];
  for (const p of plan) {
    for (const target of targetsOf(p.row)) await addLecture({ cohort, ...target, title: p.title, youtube_id: p.cast.id, class_day: today, created_at: new Date(Date.parse(p.cast.start)).toISOString() }); // 올린 시각 = 방송을 켠 시각 (끝난 방송을 뒤늦게 채워도 지금 방송보다 앞에 오게)
    added.push(p.title);
    // 지금 켜져 있는 방송만 알려요 (끝난 방송을 뒤늦게 채운 것은 알리지 않아요)
    if (live.some((c) => c.id === p.cast.id)) await safe("push.live", async () => (await import("./pushLive")).notifyLive({ cohort, day: today, title: p.title, targets: targetsOf(p.row), admins: true }), undefined, 9000);
  }
  if (added.length > 0 || force) await setSecret(LAST, JSON.stringify({ at: now.toISOString(), added, live: live.length }));
  else {
    const raw = await getSecret(LAST);
    if (raw.includes('"error"')) await setSecret(LAST, JSON.stringify({ at: now.toISOString(), added: [], live: live.length })); // 오류가 풀렸어요
  }
  return added;
}
