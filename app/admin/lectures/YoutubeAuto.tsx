import Icon from "@/components/Icon";
import { checkYoutubeNow, unlinkYoutube } from "@/app/actions";
import type { YoutubeStatus } from "@/lib/youtubeLive";

// 유튜브 방송 자동 연결 (2026-12-22 Vella): 방송을 켜면 사이트가 링크를 따서 그 수업 칸에 자동으로 올려요.
const when = (iso: string | null) => (iso ? new Date(Date.parse(iso) + 9 * 3600 * 1000).toISOString().slice(5, 16).replace("-", "/").replace("T", " ") : null);
const RESULT: Record<string, { ok: boolean; text: string }> = {
  ok: { ok: true, text: "유튜브 채널을 연결했어요. 이제 방송을 켜면 수업 칸에 자동으로 올라가요." },
  no_refresh: { ok: false, text: "구글이 연결 정보를 주지 않았어요. 구글 계정 설정 → 보안 → '서드 파티 앱 연결'에서 이 사이트를 지운 뒤 다시 연결해 주세요." },
  no_channel: { ok: false, text: "이 계정에는 유튜브 채널이 없어요. 벨라토익 채널이 있는 계정(브랜드 계정이면 그 채널)을 골라 다시 연결해 주세요." },
  fail: { ok: false, text: "연결하지 못했어요. 구글 클라우드에서 'YouTube Data API v3'를 켰는지 확인하고 다시 눌러 주세요." },
  cancel: { ok: false, text: "연결을 취소했어요." },
};
const ERRORS: Record<string, string> = {
  reconnect: "연결이 풀렸어요. 아래 [다시 연결]을 눌러 주세요. (구글 앱 상태가 '테스트'면 7일마다 풀려요 → '프로덕션'으로 바꿔 주세요)",
  quota_or_api: "유튜브가 요청을 거절했어요. 구글 클라우드에서 'YouTube Data API v3'가 켜져 있는지 확인해 주세요.",
  token: "구글에 잠깐 연결하지 못했어요. 다음 확인 때 다시 해 봐요.",
};

export default function YoutubeAuto({ status, result }: { status: YoutubeStatus; result?: string }) {
  const r = result ? RESULT[result] : null;
  const err = status.last?.error ? ERRORS[status.last.error] ?? `유튜브 확인에 실패했어요 (${status.last.error}).` : null;
  return (
    <details id="yt" className="card !p-4 scroll-mt-24" open={!status.connected || !!r || !!err}>
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 font-jua text-lg text-sky-ink">
        <Icon name="live" size={24} />유튜브 방송 자동 연결
        <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${status.connected ? (err ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-700") : "bg-slate-100 text-slate-500"}`}>{status.connected ? (err ? "확인 필요" : "켜짐") : "연결 안 됨"}</span>
        {status.connected && status.channel && <span className="text-sm font-normal text-slate-500">{status.channel}</span>}
      </summary>
      <div className="mt-3 space-y-3 text-sm text-slate-600">
        {r && <p className={`rounded-xl px-3 py-2 font-bold ${r.ok ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>{r.text}</p>}
        {err && <p className="rounded-xl bg-red-50 px-3 py-2 font-bold text-red-700">{err}</p>}
        {!status.ready ? (
          <p>구글 로그인 키(GOOGLE_CLIENT_ID · GOOGLE_CLIENT_SECRET)가 없어 쓸 수 없어요.</p>
        ) : status.connected ? (
          <>
            <p>수업 시간에 방송을 켜면 그 방송이 <b>켜진 시각</b>에 맞는 수업 칸에 자동으로 올라가요. 앞 수업이 늦게 끝나도 같은 방송이 다음 수업에 또 올라가지 않아요. 아래 판에 직접 붙이는 것도 그대로 돼요.</p>
            <p className="text-xs text-slate-500">
              연결 {when(status.since)} · 마지막 확인 {when(status.checkedAt) ?? "아직 없음"}
              {status.last?.added?.length ? ` · 방금 올림: ${status.last.added.join(", ")}` : status.last && !status.last.error ? ` · 켜진 방송 ${status.last.live ?? 0}개` : ""}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <form action={checkYoutubeNow}><button className="btn !px-4 !py-2 !text-sm">지금 확인</button></form>
              <a href="/api/auth/google?admin=yt" className="btn-ghost !px-4 !py-2 !text-sm">다시 연결</a>
              <form action={unlinkYoutube} className="ml-auto"><button className="text-xs text-slate-400 underline">연결 끊기</button></form>
            </div>
            <p className="text-xs text-slate-400">확인은 수업 시간(시작 15분 전 ~ 끝)에 학생이나 쌤이 강의실 · 강의 관리를 열 때 25초에 한 번 해요. 비공개 방송은 올리지 않아요.</p>
          </>
        ) : (
          <>
            <p>벨라토익 유튜브 채널을 한 번 연결해 두면, 방송을 켤 때마다 링크를 붙이지 않아도 수업 칸에 자동으로 올라가요. 사이트는 채널을 <b>읽기만</b> 해요(영상을 올리거나 지우지 못해요).</p>
            <a href="/api/auth/google?admin=yt" className="btn inline-flex !px-4 !py-2 !text-sm">유튜브 채널 연결하기</a>
          </>
        )}
      </div>
    </details>
  );
}
