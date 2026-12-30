import type { Application } from "./db";
import { COURSES, booksFor, calcAmount, deskMinDay, isTimeSlot, roundOf, slotsFor, todayKST, type CourseId, type Kind, type Track } from "./config";
import { PROMO_AMOUNT } from "./promo";
import { deskOpenDays, deskOpenOn, deskSlots } from "./deskHours";

// 관리자 미리보기용 예시 신청 (/my/preview). 저장하지 않고 화면에만 써요 — 이름은 늘 '홍길동' (2026-12-28 Vella: 제출 후 화면 확인)
export function sampleApplication(q: Record<string, string | undefined>, cohort: string, openDay: string | null): Application {
  const kind: Kind = q.kind === "online" ? "online" : "onsite";
  const course: CourseId = q.course && Object.hasOwn(COURSES, q.course) ? (q.course as CourseId) : "start";
  const track: Track = COURSES[course].tracks.includes(q.track as Track) ? (q.track as Track) : "all";
  const slots = slotsFor(cohort, { course, track });
  const slot = isTimeSlot(q.slot ?? "") && slots.includes(q.slot as never) ? (q.slot as (typeof slots)[number]) : slots[0];
  const pickup = kind === "online" && q.pickup === "delivery" ? "delivery" : "classroom";
  const desk = pickup === "classroom" && (kind === "online" || q.desk !== "0"); // desk=0 = 일반 현장 신청(첫 수업 날 수령)
  const day = q.d && deskOpenOn(q.d) ? q.d : deskOpenDays(deskMinDay(cohort, todayKST(), openDay), 1)[0];
  const time = q.t && deskSlots(day).includes(q.t) ? q.t : "15:00";
  const books = booksFor(course, track, roundOf(cohort));
  const status = q.st === "paid" || q.st === "shipped" ? q.st : "pending";
  const discount = q.promo === "1" ? PROMO_AMOUNT : 0; // 후기 이벤트 할인 화면 미리보기
  return {
    id: "preview", cohort, kind, course, track, continuing: false, slot, books, pickup,
    pickup_date: desk ? day : null, pickup_time: desk ? time : null,
    name: "홍길동", phone: null, depositor: "홍길동", address: null,
    amount: calcAmount(books, pickup, discount), discount, status, pin_hash: null, created_at: new Date().toISOString(),
  };
}
