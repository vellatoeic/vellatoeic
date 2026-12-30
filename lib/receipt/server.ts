// ── 수강증 글자 읽기 (서버 전용, 신청서 서버 동작만 써요) ──
// 스위치·월 상한·사용량은 lib/receipt/usage.ts (엔진 없이 설정만).
import "server-only";
import sharp from "sharp";
import { readReceiptText, tesseractOcr } from "./ocr/engine";
import { receiptReadEnough } from "./enough";
import { countOcr } from "./usage";

// 사진 → 원문. 실패해도 던지지 않아요(이유를 돌려줘요). 읽기를 시도하면 성공·실패와 상관없이 한 장으로 세요.
export async function ocrReceipt(bytes: Uint8Array, mimeType: string) {
  const started = Date.now();
  const out = await readReceiptText(tesseractOcr, { bytes, mimeType, enough: receiptReadEnough }); // 필요한 칸이 다 읽히면 남은 읽기를 건너뛰어요 (lib/receipt/enough.ts)
  if (out.ok || out.reason !== "ocr_busy") await countOcr().catch(() => {}); // 줄만 서다 돌아간 것은 세지 않아요
  return { ...out, ms: Date.now() - started };
}

// 사진 → 원문만 (수강증이 아닌 캡처용: 특강 네이버 후기). 읽기를 시도하면 한 장으로 세요.
export async function ocrReceiptText(bytes: Uint8Array, mimeType: string): Promise<{ ok: true; text: string } | { ok: false; reason: string }> {
  const out = await readReceiptText(tesseractOcr, { bytes, mimeType });
  await countOcr().catch(() => {});
  return out.ok ? { ok: true, text: out.result.text } : { ok: false, reason: out.reason };
}

// 선생님 확인용으로 보관할 줄인 사진 (가로 최대 900px, JPEG). 보통 60~150KB예요.
export async function shrinkForReview(bytes: Uint8Array): Promise<Buffer | null> {
  try {
    return await sharp(bytes, { limitInputPixels: 40_000_000 }).rotate().resize({ width: 900, withoutEnlargement: true }).jpeg({ quality: 70, mozjpeg: true }).toBuffer();
  } catch {
    return null;
  }
}
