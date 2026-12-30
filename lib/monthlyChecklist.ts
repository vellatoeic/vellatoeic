import "server-only";
import { CHAT_ON_SITE, TIME_SLOTS, cohortSlots, todayKST, type TimeSlot } from "./config";
import { getSetting, listApplications, listAudios, listLectures, listSpecialLectures } from "./db";
import { holidaysOf, scheduleDays } from "./classCalendar";
import { classCohortNow } from "./classCohort";
import { SCHEDULE_CLASSES, type ScheduleClass } from "./schedule";
import { shiftMonth } from "./signupMonths";
import { oldAnswerKey, oldBookIds, oldBookKey } from "./oldBook";
import { currentAltIssues } from "./altIssuesServer";

// ── 관리자 첫 화면 '📅 이번 달 할 일' 자동 점검 ──
// 상태: done(✅) / todo(⚠️ + 바로가기) / later(회색 '○일부터')
export type CheckItem = { key: string; title: string; state: "done" | "todo" | "later"; from?: string; detail?: string; href?: string; warn?: string; action?: "kick" | "schedule" };

const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
export const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;

// 그 기수 모든 반 중 가장 이른 첫 수업일
async function firstClassDay(cohort: string) {
  const days = (await Promise.all((Object.keys(SCHEDULE_CLASSES) as ScheduleClass[]).map(async (k) =>
    scheduleDays(cohort, k)))).flat().sort(); // 공휴일 제외
  return days[0] ?? `${cohort}-01`;
}

// 준비할 기수: 이번 달 개강 전이면 이번 달, 개강했으면 다음 달
export async function targetCohort(today = todayKST()) {
  const thisMonth = today.slice(0, 7);
  return today < (await firstClassDay(thisMonth)) ? thisMonth : shiftMonth(thisMonth, 1);
}

export async function monthlyChecklist(today = todayKST()): Promise<{ cohort: string; first: string; items: CheckItem[] }> {
  const cohort = await targetCohort(today);
  const first = await firstClassDay(cohort);
  const running = await classCohortNow(today);
  const [audios, specials, lectures, apps, confirmed, holidays, kicked, chatLink] = await Promise.all([
    listAudios(cohort), listSpecialLectures(), listLectures(), listApplications(),
    getSetting(`schedule_confirmed:${cohort}`), holidaysOf(cohort), getSetting(`chat_kicked:${running}`), getSetting(`chat_url:${cohort}`),
  ]);
  const mon = `${Number(cohort.slice(5, 7))}월`;
  const gate = (from: string, done: boolean, rest: Omit<CheckItem, "state" | "from">): CheckItem =>
    ({ ...rest, from, state: done ? "done" : today < from ? "later" : "todo" });

  const items: CheckItem[] = [];
  // 1. 다음 달 LC 음원 업로드 (첫 수업일 7일 전부터)
  items.push(gate(addDays(first, -7), audios.length > 0, { key: "audio", title: `${mon} LC 음원 올리기`, detail: audios.length ? `${audios.length}개 올림` : "아직 없어요", href: `/admin/audio?c=${cohort}` }));
  // 2. 다음 달 특강: 요일 고르기 → 초안 확인 → 공개 (전달 20일부터, 공개까지 해야 ✅)
  const monthSpecials = specials.filter((e) => e.event_date.startsWith(cohort));
  const published = monthSpecials.filter((e) => e.published !== false).length;
  const draftCount = monthSpecials.length - published;
  const weekday = await getSetting(`special_weekday:${cohort}`);
  items.push(gate(`${shiftMonth(cohort, -1)}-20`, published > 0 && draftCount === 0, {
    key: "special", title: `${mon} 특강 요일 고르기 → 초안 확인 → 공개`,
    detail: !weekday && monthSpecials.length === 0 ? "[일정표]에서 특강 날짜를 골라 주세요" : draftCount ? `초안 ${draftCount}개 공개 전` : published ? `${published}개 공개` : "수업일 [확인했어요]를 누르면 초안이 생겨요",
    href: !weekday && monthSpecials.length === 0 ? `/admin/schedule?cohort=${cohort}` : "/admin/special",
  }));
  // 3. 다음 달 수업일 확인 ([수업일 설정] '확인' 버튼). 공휴일 있는 달은 빨간 강조
  const holidayNames = Object.entries(holidays).map(([d, n]) => `${md(d)} ${n}`);
  items.push({
    key: "schedule", title: `${mon} 수업일 확인`, state: confirmed === "1" ? "done" : "todo", href: `/admin/schedule?cohort=${cohort}`, action: "schedule",
    detail: confirmed === "1" ? "확인 완료" : "반별 수업일을 보고 [확인]을 눌러 주세요",
    warn: holidayNames.length ? `공휴일 ${holidayNames.length}일: ${holidayNames.join(", ")} — 수업일이 밀리는지 꼭 확인` : undefined,
  });
  // 4. 개강일 라이브 링크 (개강 전날부터, 오전·저녁 각각)
  const liveSlots = cohortSlots(cohort); // 방학 달은 오전·오후·저녁
  const has = (slot: TimeSlot) => lectures.some((l) => l.cohort === cohort && l.slot === slot);
  items.push(gate(addDays(first, -1), liveSlots.every(has), { key: "live", title: `개강일(${md(first)}) 라이브 링크 등록`, detail: liveSlots.map((sl) => `${TIME_SLOTS[sl].replace("반", "")} ${has(sl) ? "등록됨" : "필요"}`).join(" · "), href: "/admin/lectures" }));
  // 5·6. 개강 3일 전부터: 입금 대기 · 불라방 택배 미발송
  const mine = apps.filter((a) => a.cohort === cohort);
  const pending = mine.filter((a) => a.status === "pending").length;
  const unshipped = mine.filter((a) => a.kind === "online" && a.pickup === "delivery" && a.status === "paid").length;
  items.push(gate(addDays(first, -3), pending === 0, { key: "pending", title: `개강 전 입금 대기 ${pending}명`, href: `/admin?c=${cohort}&p=pending` }));
  items.push(gate(addDays(first, -3), unshipped === 0, { key: "delivery", title: `개강 전 불라방 택배 미발송 ${unshipped}명`, href: "/admin/delivery?pick=ship" }));
  // 격일반 확인 필요 (요일·이어듣기)
  const alt = await currentAltIssues(today);
  items.push({ key: "alt", title: `격일반 확인 필요 ${alt.length}건`, state: alt.length ? "todo" : "done", detail: alt.length ? "요일·이어듣기를 지난달 기록과 맞춰 주세요" : "모두 맞아요", href: "/admin#alt" });
  // 7. 단톡방: 이번 달 환불 학생 내보내기 / 매달 1일 참여코드 바꾸기
  const refunded = apps.filter((a) => a.cohort === running && a.status === "refunded");
  const kickedIds = new Set(kicked.split(",").filter(Boolean));
  const toKick = refunded.filter((a) => !kickedIds.has(a.id));
  items.push({
    key: "kick", title: `단톡방: 이번 달 환불 학생 ${toKick.length}명 내보내기`, state: toKick.length === 0 ? "done" : "todo", action: "kick",
    detail: toKick.length ? toKick.map((a) => a.name).join(", ") : refunded.length ? "모두 내보냈어요" : "환불 학생 없음",
  });
  // 단톡방은 달마다 새로 열어요: 다음 달 방 링크·참여코드 넣기 (개강 7일 전부터, 학생에게는 개강 전날부터 보여요)
  if (CHAT_ON_SITE) items.push(gate(addDays(first, -7), !!chatLink, { key: "chat", title: `${mon} 단톡방 링크 넣기`, detail: chatLink ? "넣었어요 · 학생에게는 개강 전날부터 보여요" : "새 오픈채팅을 만들고 기본 설정에 넣어요", href: "/admin#settings" }));
  // 답안 확인 링크: 달마다 새로 넣어요 (비면 학생 숙제 칸에 [답안 확인] 버튼이 안 보여요) · 이전 교재를 받은 학생이 있으면 그 답안 링크도
  const [ansStart, ansSolve, oldIds, oldUrl] = await Promise.all([`answer_url:${cohort}:start`, `answer_url:${cohort}:solve`, oldBookKey(cohort), oldAnswerKey(cohort)].map((k) => getSetting(k)));
  const noAns = [!ansStart && "시작반", !ansSolve && "문풀반", !!oldIds && !oldUrl && `이전 교재 단어 답안(${oldBookIds(oldIds).length}명)`].filter(Boolean);
  items.push(gate(addDays(first, -7), noAns.length === 0, { key: "answers", title: `${mon} 답안 확인 링크 넣기`, detail: noAns.length ? `아직 없어요: ${noAns.join(" · ")}` : "모두 넣었어요", href: "/admin/stamps" }));
  return { cohort, first, items };
}
