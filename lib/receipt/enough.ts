// 수강증 글자 읽기를 "여기서 멈춰도 되나" (2026-12-02, 속도 점검)
// 엔진은 사진을 여러 방식(흑백·흰 글자만·원본 크기…)으로 바꿔 차례로 읽다가, 판정에 필요한 칸이 다 나오면 남은 방식을 건너뛰어요.
// 키트의 조건(parsedComplete)은 배지의 '○월 과정'(courseMonth)을 꼭 요구하는데, 실제 벨라토익 수강증에서는 51장 중 6장만 읽혔어요
// (대부분 수강요일 칸 '[4주-12/01]'의 시작 달로 판정). 그래서 한 번도 일찍 멈추지 못하고 늘 끝까지(3번, 한 번에 약 2초) 읽었어요.
// 여기서는 '과정 달 또는 시작 달' 중 하나면 되게 하고, 나머지 칸(센터·벨라토익·카드·종합/단과·레벨·요일·시간·강의실·현재시간·수강생 이름)은 그대로 다 요구해요.
import { parseReceipt, receiptCourseMonth, receiptStudentName } from "./receipt";

export function receiptReadEnough(text: string): boolean {
  const p = parseReceipt(text);
  return (
    p.gates.academy &&
    p.brandExact &&
    p.card &&
    p.kind != null &&
    p.level != null &&
    p.track != null &&
    p.time != null &&
    receiptCourseMonth(p) != null &&
    p.capturedAt != null &&
    (p.modeEvidence === "online" || p.modeEvidence === "room") &&
    receiptStudentName(p.text) != null
  );
}
