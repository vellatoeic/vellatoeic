import Link from "next/link";
import { isAdmin } from "@/lib/auth";
import { getSetting, isPreview } from "@/lib/db";
import { benchReceipts, benchVariants } from "./actions";
import LoginForm from "../LoginForm";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
export const metadata = { robots: { index: false } };

const when = (iso: string) => new Date(iso).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
type Bench = { ran_at: string; width: number; candidates: number; rows: { before: string; after: string; same: boolean; ms: number; first_ms: number | null; px: string }[] };

// 수강증 속도 시험 (관리자 전용, 2026-12-01): 보관 중인 실제 수강증 사진을 실제 서버에서 다시 읽어, 줄인 사진으로도 같은 반이 나오는지·몇 초 걸리는지 재요.
export default async function ReceiptBenchPage() {
  if (!(await isAdmin())) return <LoginForm preview={isPreview} />;
  const variants = await getSetting("receipt_bench_variants").then((v) => (v ? (JSON.parse(v) as { ran_at: string; candidates: number; rows: { px: string; first_ms: number | null; steps: { name: string; ms: number; alone: boolean; upTo: boolean }[] }[] }) : null)).catch(() => null);
  const bench = await getSetting("receipt_bench").then((v) => (v ? (JSON.parse(v) as Bench) : null)).catch(() => null);
  return (
    <div className="mx-auto max-w-2xl space-y-4 pt-8">
      <p><Link href="/admin#receipt-log" className="text-sm text-sky-deep underline">← 관리 화면으로</Link></p>
      <h1 className="font-jua text-3xl text-sky-ink">수강증 속도 시험</h1>
      <p className="text-sm text-slate-600">보관 중인 실제 수강증 사진(확인 대기 · 제출 전)을 서버에서 다시 읽어 봐요. 사진과 이름은 서버 밖으로 나가지 않고, 결과(같은 반이 나왔는지 · 몇 초)만 남아요. 한 번 누르면 30~40초 걸려요.</p>
      <form action={benchReceipts} className="flex flex-wrap gap-2">
        <button name="width" value="900" className="btn !py-2.5 !text-sm">보관 사진(900px)으로 시험</button>
        <button name="width" value="700" className="btn-ghost !py-2.5 text-sm">더 작게(700px) 시험</button>
      </form>
      <form action={benchVariants}>
        <button className="btn !py-2.5 !text-sm">읽기 순서 시험 (변형별 · 30초쯤)</button>
      </form>
      {variants && (
        <div className="card space-y-2 text-sm">
          <p className="font-bold text-sky-ink">읽기 순서 시험 · {when(variants.ran_at)} · 대상 {variants.candidates}장 중 {variants.rows.length}장</p>
          {variants.rows.map((r, i) => (
            <div key={i} className="text-xs text-slate-600">
              <p className="font-bold">{r.px} · 처음 읽을 때 {r.first_ms ? (r.first_ms / 1000).toFixed(1) : "-"}초</p>
              <ul className="tabular-nums">{r.steps.map((x, j) => <li key={j}>{x.name} · {(x.ms / 1000).toFixed(1)}초 · 이것만으로 {x.alone ? "충분" : "부족"} · 여기까지 {x.upTo ? "충분" : "부족"}</li>)}</ul>
            </div>
          ))}
        </div>
      )}
      {bench ? (
        <div className="card space-y-2 text-sm">
          <p className="font-bold text-sky-ink">{when(bench.ran_at)} · 가로 {bench.width}px · 대상 {bench.candidates}장 중 {bench.rows.length}장 시험</p>
          <p>같은 결과 <b className={bench.rows.every((r) => r.same) ? "text-emerald-700" : "text-red-600"}>{bench.rows.filter((r) => r.same).length}/{bench.rows.length}</b> · 평균 {bench.rows.length ? (bench.rows.reduce((n, r) => n + r.ms, 0) / bench.rows.length / 1000).toFixed(1) : "-"}초</p>
          <ul className="space-y-1 text-xs text-slate-600">
            {bench.rows.map((r, i) => <li key={i} className="tabular-nums">{r.same ? "같음" : "다름"} · {(r.ms / 1000).toFixed(1)}초 (처음 {r.first_ms ? (r.first_ms / 1000).toFixed(1) : "-"}초) · {r.px} · {r.before} → {r.after}</li>)}
          </ul>
        </div>
      ) : <p className="card text-center text-sm text-slate-500">아직 시험한 기록이 없어요.</p>}
    </div>
  );
}
