"use server";

// 신청서 맨 위 '수강증 올리기' — 사진을 받아 글자를 읽고, 찾은 반을 신청서에 돌려줘요.
// 판정은 lib/receipt/analyze.ts 한곳, 글자 읽기·월 상한은 lib/receipt/server.ts.
import { isAdmin } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { todayKST, type Kind } from "@/lib/config";
import { createReceiptCheck } from "@/lib/db";
import { allow } from "@/lib/rateLimit";
import { analyzeReceipt, type ReceiptAnalysis } from "@/lib/receipt/analyze";
import type { ReceiptClass } from "@/lib/receipt/classes";
import { ocrReceipt, shrinkForReview } from "@/lib/receipt/server";
import { ocrAllowed } from "@/lib/receipt/usage";
import { signupMonths } from "@/lib/signupMonthsServer";
import { scheduleDays } from "@/lib/classCalendar";
import { SCHEDULE_CLASSES, scheduleClassFor, type ScheduleClass } from "@/lib/schedule";

const dayText = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}(${"일월화수목금토"[new Date(`${d}T00:00:00Z`).getUTCDay()]})`;

// [일정표] 기준 반별 수업일 (기수 × 7개 반) — 수업일이 없는 반은 수강증이 그 반으로 맞춰지지 않고, 찾은 반에는 기간을 보여줘요
async function timetableOf(cohorts: string[]) {
  const keys = Object.keys(SCHEDULE_CLASSES) as ScheduleClass[];
  const rows = await Promise.all(cohorts.flatMap((c) => keys.map(async (k) => [`${c}|${k}`, await scheduleDays(c, k)] as const)));
  const days = new Map(rows);
  const of = (c: Pick<ReceiptClass, "cohort" | "course" | "track">) => days.get(`${c.cohort}|${scheduleClassFor(c.course, c.track)}`) ?? [];
  return {
    open: (c: ReceiptClass) => of(c).length > 0,
    line: (c: ReceiptClass) => { const d = of(c); return d.length ? `수업 ${dayText(d[0])} ~ ${dayText(d.at(-1)!)} · ${d.length}회` : ""; },
  };
}

export type ReceiptResult = {
  id?: string;
  status: "match" | "review" | "reject" | "skipped" | "error";
  message: string;
  classes: ReceiptClass[];
  kind: Kind | null;
  receiptName?: string | null; // 수강증 수강생 칸에서 읽은 이름 (올린 본인 확인 창에만 보여줘요)
  notReceipt?: boolean; // 수강증 카드(수강생·강사·수강시간 칸)가 안 보이는 다른 화면 → 경고 창 (2026-12-01)
  schedules?: string[]; // classes와 같은 순서: [일정표] 기준 그 반 수업 기간 (예: 수업 12/1(화) ~ 12/24(목) · 16회)
};

const MAX_BYTES = 4 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

const SKIPPED = "지금은 수강증을 자동으로 읽지 않아요. 아래에서 반을 직접 골라 주세요. 선생님이 수강증을 보고 확인해 드려요.";
const UNREADABLE = "수강증을 자동으로 읽지 못했어요. 아래에서 반을 직접 골라 주세요. 선생님이 수강증을 보고 확인해 드려요.";

export async function readReceiptAction(fd: FormData): Promise<ReceiptResult> {
  const file = fd.get("receipt");
  if (!(file instanceof File) || file.size === 0) return { status: "error", message: "수강증 사진을 골라 주세요.", classes: [], kind: null };
  if (!TYPES.includes(file.type)) return { status: "error", message: "사진 파일(JPG·PNG)만 올릴 수 있어요. 수강증 화면을 캡처해서 올려 주세요.", classes: [], kind: null };
  if (file.size > MAX_BYTES) return { status: "error", message: "사진이 너무 커요. 수강증 화면을 캡처한 사진으로 올려 주세요.", classes: [], kind: null };

  // 같은 사람이 계속 올리는 것을 막아요 (10분에 6번)
  const ip = ((await headers()).get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  if (!allow(`receipt:${ip}`, 6, 10 * 60 * 1000)) return { status: "error", message: "잠시 뒤(10분) 다시 올려 주세요.", classes: [], kind: null };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const cohorts = (await signupMonths()).map((m) => m.cohort);
  const table = await timetableOf(cohorts).catch(() => null);
  const today = todayKST();
  const image_hash = createHash("sha256").update(bytes).digest("hex");

  let analysis: ReceiptAnalysis | null = null;
  let outcome: "match" | "review" | "reject" | "skipped" = "skipped";
  let message = SKIPPED;
  let ocr_text: string | null = null;
  let ocr_ms: number | null = null;
  let reasons: string[] = [];

  const allowed = await ocrAllowed();
  if (!allowed.ok) reasons = [allowed.reason === "off" ? "글자 읽기를 꺼 둔 동안 올린 수강증" : "이번 달 글자 읽기 상한에 닿은 뒤 올린 수강증"];
  else {
    const out = await ocrReceipt(bytes, file.type);
    ocr_ms = out.ms;
    if (!out.ok) {
      outcome = "review";
      message = UNREADABLE;
      reasons = [`글자를 읽지 못함 (${out.reason.slice(0, 60)})`];
    } else {
      ocr_text = out.result.text;
      analysis = analyzeReceipt(out.result.text, cohorts, today, table?.open);
      outcome = analysis.status;
      message = analysis.message;
      reasons = analysis.reasons;
      // 수강증 카드가 아닌 화면(마이페이지·결제 내역 등)을 올린 경우: 학생에게 경고 창, 선생님 확인 까닭에도 적어요
      if (analysis.status !== "match" && !analysis.reading.card) reasons = ["수강증 카드가 아닌 다른 화면으로 보여요", ...reasons];
    }
  }

  // 줄인 사진(약 70KB)을 잠깐 보관해요. 제출할 때 자동 확인되면 바로 지우고(다운로드가 없어 전송량은 그대로),
  // 이름이 다르거나 같은 수강증처럼 선생님 확인이 필요하면 확인 7일 뒤까지 남겨요. 제출 안 한 사진은 하루 뒤 지워요.
  const image = (await shrinkForReview(bytes)) ?? undefined;
  const id = await createReceiptCheck({
    outcome,
    cohorts,
    classes: analysis?.classes ?? [],
    kind: analysis?.kind ?? null,
    receipt_name: analysis?.receiptName ?? null,
    captured_at: analysis?.capturedAt ?? null,
    image_hash,
    reading: (analysis?.reading as unknown as Record<string, unknown>) ?? {},
    reasons,
    ocr_text,
    ocr_ms,
  }, image);

  const classes = analysis?.classes ?? [];
  const notReceipt = !!analysis && analysis.status !== "match" && !analysis.reading.card;
  return { id, status: outcome, message, classes, notReceipt, kind: analysis?.kind ?? null, receiptName: analysis?.receiptName ?? null, schedules: table ? classes.map(table.line) : [] };
}


// ── 수강증 속도 시험 (관리자 전용, 2026-12-01) ──
// 보관 중인 실제 수강증 사진(가로 900px로 줄인 사본)을 실제 서버에서 다시 읽어, 줄인 사진으로도 처음과 같은 반이 나오는지·몇 초 걸리는지 재요.
// 사진·이름은 서버 밖으로 나가지 않고, 결과(판정·시간)만 settings.receipt_bench 에 남겨요. 읽은 장수는 월 사용량에 넣지 않아요.
export async function benchReceipts(fd: FormData) {
  if (!(await isAdmin())) return;
  const width = Math.min(900, Math.max(500, Number(fd.get("width")) || 900));
  const { listReceiptChecks, receiptImageBytes, setSetting } = await import("@/lib/db");
  const { readReceiptText, tesseractOcr } = await import("@/lib/receipt/ocr/engine");
  const { readEnoughFor } = await import("@/lib/receipt/receipt");
  const sharp = (await import("sharp")).default;
  const all = [...(await listReceiptChecks("read")), ...(await listReceiptChecks("review"))].filter((c) => c.image_path && c.ocr_text);
  // 처음에 '정상으로 읽음'이었던 것 먼저, 그다음 카드가 보였던 것 (엉뚱한 화면은 시험 대상이 아니에요)
  const picks = [...all.filter((c) => c.outcome === "match"), ...all.filter((c) => c.outcome !== "match" && (c.reading as { card?: boolean }).card)].slice(0, 5);
  const today = todayKST();
  const key = (cs: { cohort: string; course: string; track: string; slot: string }[]) => cs.map((c) => `${c.cohort}/${c.course}/${c.track}/${c.slot}`).sort().join("|");
  const rows: { at: string; before: string; after: string; same: boolean; ms: number; first_ms: number | null; px: string }[] = [];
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
    const table = await timetableOf(c.cohorts).catch(() => null);
    const again = out.ok ? analyzeReceipt(out.result.text, c.cohorts, today, table?.open) : null;
    rows.push({
      at: c.created_at,
      before: `${c.outcome}${c.classes.length ? ` ${key(c.classes)}` : ""}`,
      after: again ? `${again.status}${again.classes.length ? ` ${key(again.classes)}` : ""}` : `읽기 실패(${out.ok ? "" : out.reason.slice(0, 30)})`,
      same: !!again && again.status === c.outcome && key(again.classes) === key(c.classes),
      ms,
      first_ms: c.ocr_ms,
      px: `${meta.width}x${meta.height}`,
    });
  }
  await setSetting("receipt_bench", JSON.stringify({ ran_at: new Date().toISOString(), width, candidates: all.length, rows }).slice(0, 6000));
  revalidatePath("/admin");
}
