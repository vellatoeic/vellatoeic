// ── 네이버 후기 캡처 판정 (DB·OCR 없이 계산. 테스트: tests/special-rules.test.ts) ──
// 2026-11-29 Vella: 2회차 특강은 네이버 후기를 쓴 수강생만. 캡처에서 읽은 글자가 '네이버 후기 화면'으로 보이면 신청이 열려요.
// 통과 조건(모두): ① 후기 화면 글자(리뷰·후기·방문자·영수증·별점 중 하나) ② 우리 학원 글자(벨라·YBM·와이비엠·토익·서면 중 하나) ③ 글자가 충분히 읽힘(공백 빼고 30자 이상)
// 너무 엄격하면 진짜 후기도 막혀서 느슨하게 봐요. 대신 같은 캡처를 다른 학생이 쓰면 막고(지문), 관리자가 [특강 관리]에서 직접 열어 줄 수도 있어요.
const REVIEW_WORDS = ["리뷰", "후기", "방문자", "영수증", "별점"];
const PLACE_WORDS = ["벨라", "YBM", "와이비엠", "토익", "서면"];
export const MIN_REVIEW_TEXT = 30;

export function judgeNaverReview(raw: string): { ok: true } | { ok: false; reason: string } {
  const compact = (raw ?? "").normalize("NFKC").replace(/\s+/g, "");
  const upper = compact.toUpperCase();
  if (compact.length < MIN_REVIEW_TEXT) return { ok: false, reason: "캡처에서 글자를 거의 읽지 못했어요. 후기 화면 전체가 또렷하게 보이도록 다시 캡처해 주세요." };
  if (!REVIEW_WORDS.some((w) => compact.includes(w))) return { ok: false, reason: "네이버 후기 화면이 아닌 것 같아요. 내가 쓴 후기(리뷰)가 보이는 화면을 캡처해 주세요." };
  if (!PLACE_WORDS.some((w) => upper.includes(w.toUpperCase()))) return { ok: false, reason: "벨라토익(YBM 서면) 후기인지 확인하지 못했어요. 학원 이름이 함께 보이도록 캡처해 주세요." };
  return { ok: true };
}
