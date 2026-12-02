"use server";

import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/auth";
import { todayKST } from "@/lib/config";

// 수강증 속도 시험 (관리자 전용, 2026-12-01)
// 보관 중인 실제 수강증 사진(가로 900px로 줄인 사본)을 실제 서버에서 다시 읽어, 줄인 사진으로도 처음과 같은 반이 나오는지·몇 초 걸리는지 재요.
// 사진·이름은 서버 밖으로 나가지 않고, 결과(판정·시간)만 settings.receipt_bench 에 남겨요. 읽은 장수는 월 사용량에 넣지 않아요.
// 글자 읽기 엔진은 버튼을 누를 때만 불러와요 — 파일 맨 위에서 불러오면 빌드 때 엔진의 sharp 설정(SVG 막기)이 걸려 미리보기 이미지(opengraph-image) 만들기가 실패해요.
export async function benchReceipts(fd: FormData) {
  if (!(await isAdmin())) return;
  const width = Math.min(900, Math.max(500, Number(fd.get("width")) || 900));
  const { listReceiptChecks, receiptImageBytes, setSetting } = await import("@/lib/db");
  const { readReceiptText, tesseractOcr } = await import("@/lib/receipt/ocr/engine");
  const { readEnoughFor } = await import("@/lib/receipt/receipt");
  const { analyzeReceipt } = await import("@/lib/receipt/analyze");
  const sharp = (await import("sharp")).default;
  const all = [...(await listReceiptChecks("read")), ...(await listReceiptChecks("review"))].filter((c) => c.image_path && c.ocr_text);
  // 처음에 '정상으로 읽음'이었던 것 먼저, 그다음 카드가 보였던 것 (엉뚱한 화면은 시험 대상이 아니에요)
  const picks = [...all.filter((c) => c.outcome === "match"), ...all.filter((c) => c.outcome !== "match" && (c.reading as { card?: boolean }).card)].slice(0, 5);
  const today = todayKST();
  const key = (cs: { cohort: string; course: string; track: string; slot: string }[]) => cs.map((c) => `${c.cohort}/${c.course}/${c.track}/${c.slot}`).sort().join("|");
  const rows: { before: string; after: string; same: boolean; ms: number; first_ms: number | null; px: string }[] = [];
  const started = Date.now();
  for (const c of picks) {
    if (Date.now() - started > 40_000) break; // 함수 시간 제한 안에서 끝내요
    const bytes = await receiptImageBytes(c.image_path!);
    if (!bytes) continue;
    const img = width < 900 ? await sharp(bytes).resize({ width, withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer() : bytes;
    const meta = await sharp(img).metadata();
    const t = Date.now();
    const out = await readReceiptText(tesseractOcr, { bytes: img, mimeType: "image/jpeg", enough: readEnoughFor(null) });
    const ms = Date.now() - t;
    const again = out.ok ? analyzeReceipt(out.result.text, c.cohorts, today) : null;
    rows.push({
      before: `${c.outcome}${c.classes.length ? ` ${key(c.classes)}` : ""}`,
      after: again ? `${again.status}${again.classes.length ? ` ${key(again.classes)}` : ""}` : `읽기 실패(${out.ok ? "" : out.reason.slice(0, 30)})`,
      same: !!again && again.status === c.outcome && key(again.classes) === key(c.classes),
      ms,
      first_ms: c.ocr_ms,
      px: `${meta.width}x${meta.height}`,
    });
  }
  await setSetting("receipt_bench", JSON.stringify({ ran_at: new Date().toISOString(), width, candidates: all.length, rows }).slice(0, 6000));
  revalidatePath("/admin/receipt-bench");
}

// 변형별 시험: 수강증 한 장을 변형(흑백 · 흰 글자만 · 카드 자르기 등)마다 따로 읽어, 어느 변형이 얼마나 걸리고 그것만으로 충분한지 봐요.
// → 어떤 순서로 읽어야 가장 빨리 끝나는지 정하는 자료. 결과만 settings.receipt_bench_variants 에 남겨요.
export async function benchVariants() {
  if (!(await isAdmin())) return;
  const { listReceiptChecks, receiptImageBytes, setSetting } = await import("@/lib/db");
  const { recognizeEachVariant } = await import("@/lib/receipt/ocr/engine");
  const { receiptReadEnough } = await import("@/lib/receipt/enough");
  const sharp = (await import("sharp")).default;
  const all = (await listReceiptChecks("read")).filter((c) => c.image_path && c.outcome === "match");
  // 종류가 다른 수강증부터 (같은 반만 여러 장 읽지 않게)
  const seen = new Set<string>();
  const picks = all.filter((c) => { const k = JSON.stringify(c.classes); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 3);
  const rows: { px: string; first_ms: number | null; steps: { name: string; ms: number; alone: boolean; upTo: boolean }[] }[] = [];
  const started = Date.now();
  for (const c of picks) {
    if (Date.now() - started > 32_000) break;
    const bytes = await receiptImageBytes(c.image_path!);
    if (!bytes) continue;
    const meta = await sharp(bytes).metadata();
    try {
      rows.push({ px: `${meta.width}x${meta.height}`, first_ms: c.ocr_ms, steps: await recognizeEachVariant(bytes, receiptReadEnough) });
    } catch (err) {
      rows.push({ px: `${meta.width}x${meta.height}`, first_ms: c.ocr_ms, steps: [{ name: `실패: ${err instanceof Error ? err.message.slice(0, 40) : "?"}`, ms: 0, alone: false, upTo: false }] });
    }
  }
  await setSetting("receipt_bench_variants", JSON.stringify({ ran_at: new Date().toISOString(), candidates: all.length, rows }).slice(0, 6000));
  revalidatePath("/admin/receipt-bench");
}
