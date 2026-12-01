// 수강증 읽기 기록: 수강증을 올렸지만 신청서 제출까지 가지 못한 기록 (3일 보관, 2026-12-01 Vella: "제대로 올렸는데 안 된다"는 학생을 내가 확인할 수 있게)
// 누가(수강생 칸 이름) · 언제 · 어떻게 읽혔는지 · 왜 멈췄는지 · 올린 사진까지 한 줄로 보여줘요.
import { getSetting, listReceiptChecks, receiptImageUrl, type ReceiptCheck } from "@/lib/db";
import { benchReceipts } from "@/app/receiptActions";
import { classTextWithLevel } from "@/lib/receipt/classes";

const when = (iso: string) => new Date(iso).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });

function verdict(c: ReceiptCheck): { tone: string; label: string; hint: string } {
  const card = (c.reading as { card?: boolean } | null)?.card;
  if (c.outcome === "match") return { tone: "bg-emerald-100 text-emerald-700", label: "정상으로 읽음", hint: "수강증은 읽혔어요. 그 뒤 [모두 맞아요] 또는 신청서 제출에서 멈췄어요." };
  if (c.outcome === "skipped" || !c.ocr_text) return { tone: "bg-slate-200 text-slate-700", label: "글자 읽기 실패", hint: "사진이 너무 크거나 읽는 데 30초가 넘었어요. 학생은 반을 직접 골라 신청할 수 있어요." };
  if (c.outcome === "reject" || card === false) return { tone: "bg-red-100 text-red-600", label: "수강증 카드 아님 · 막힘", hint: "수강생·강사·수강시간 칸이 한 화면에 안 보였어요. 사진을 확인해 주세요." };
  return { tone: "bg-amber-100 text-amber-700", label: "일부만 읽음", hint: "수강증은 맞지만 몇 칸을 못 읽었어요. 학생이 반을 직접 고르면 '수강증 확인 필요'로 들어와요." };
}

export default async function ReceiptLog() {
  const rows = (await listReceiptChecks("read").catch(() => [])).slice(0, 60);
  const urls = new Map(await Promise.all(rows.map(async (c) => [c.id, c.image_path ? await receiptImageUrl(c.image_path).catch(() => null) : null] as const)));
  const blocked = rows.filter((c) => c.outcome !== "match").length;
  const bench = await getSetting("receipt_bench").then((v) => (v ? (JSON.parse(v) as { ran_at: string; width: number; candidates: number; rows: { before: string; after: string; same: boolean; ms: number; first_ms: number | null; px: string }[] }) : null)).catch(() => null);
  return (
    <details id="receipt-log" className="card scroll-mt-24 !p-4">
      <summary className="cursor-pointer font-jua text-lg text-sky-ink">
        수강증 읽기 기록 <span className="font-body text-sm font-normal text-slate-500">· 제출까지 못 간 수강증 {rows.length}건{blocked > 0 ? ` (읽기에서 멈춤 ${blocked}건)` : ""} · 3일 보관</span>
      </summary>
      <p className="mt-2 text-xs text-slate-500">학생이 &quot;수강증을 올렸는데 안 돼요&quot;라고 하면 여기서 이름과 시각으로 찾아 보세요. 같은 학생이 여러 번 올리면 여러 줄로 나와요. 신청서를 제출한 수강증은 여기 없고 신청 관리에 있어요.</p>
      {/* 속도 시험: 보관 중인 실제 수강증을 서버에서 다시 읽어 봐요 (사진은 밖으로 안 나가요) */}
      <div className="mt-3 rounded-2xl bg-sky-soft p-3 text-sm">
        <form action={benchReceipts} className="flex flex-wrap items-center gap-2">
          <b className="text-sky-ink">수강증 속도 시험</b>
          <button name="width" value="900" className="rounded-full bg-white px-3 py-1.5 text-xs font-bold text-sky-ink ring-1 ring-sky-main">보관 사진(900px)으로 시험</button>
          <button name="width" value="700" className="rounded-full bg-white px-3 py-1.5 text-xs font-bold text-sky-ink ring-1 ring-sky-main">더 작게(700px) 시험</button>
          <span className="text-xs text-slate-500">누르면 30~40초 걸려요. 끝날 때까지 기다려 주세요.</span>
        </form>
        {bench && (
          <div className="mt-2 text-xs text-slate-600">
            <p>{when(bench.ran_at)} · 가로 {bench.width}px · 대상 {bench.candidates}장 중 {bench.rows.length}장 시험 · 같은 결과 <b className={bench.rows.every((r) => r.same) ? "text-emerald-700" : "text-red-600"}>{bench.rows.filter((r) => r.same).length}/{bench.rows.length}</b> · 평균 {bench.rows.length ? (bench.rows.reduce((n, r) => n + r.ms, 0) / bench.rows.length / 1000).toFixed(1) : "-"}초</p>
            <ul className="mt-1 space-y-0.5">
              {bench.rows.map((r, i) => <li key={i} className="tabular-nums">{r.same ? "같음" : "다름"} · {(r.ms / 1000).toFixed(1)}초 (처음 {r.first_ms ? (r.first_ms / 1000).toFixed(1) : "-"}초) · {r.px} · {r.before} → {r.after}</li>)}
            </ul>
          </div>
        )}
      </div>
      {rows.length === 0 ? <p className="mt-3 rounded-2xl bg-slate-50 p-3 text-center text-sm text-slate-500">최근 3일 동안 멈춘 수강증이 없어요.</p> : (
        <ul className="mt-3 divide-y divide-sky-soft">
          {rows.map((c) => {
            const v = verdict(c);
            return (
              <li key={c.id} className="flex flex-wrap items-start gap-x-3 gap-y-1 py-2.5 text-sm">
                <span className="w-24 shrink-0 tabular-nums text-slate-500">{when(c.created_at)}</span>
                <span className="min-w-0 flex-1 space-y-0.5">
                  <span className="flex flex-wrap items-center gap-2">
                    <b className="text-sky-ink">{c.receipt_name ?? "이름 못 읽음"}</b>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${v.tone}`}>{v.label}</span>
                    {c.classes.length > 0 && <span className="text-slate-600">{c.classes.map(classTextWithLevel).join(" / ")}</span>}
                  </span>
                  <span className="block text-xs text-slate-500">{v.hint}</span>
                  {c.reasons.length > 0 && <span className="block text-xs text-amber-700">{c.reasons.join(" · ").slice(0, 200)}</span>}
                </span>
                {urls.get(c.id)
                  ? <a href={urls.get(c.id)!} target="_blank" rel="noreferrer" className="shrink-0 rounded-full bg-sky-soft px-3 py-1 text-xs font-bold text-sky-ink">올린 사진</a>
                  : <span className="shrink-0 text-xs text-slate-400">사진 없음</span>}
              </li>
            );
          })}
        </ul>
      )}
    </details>
  );
}
