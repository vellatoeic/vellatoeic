"use server";

import { oldAnswerKey, oldBookIds, oldBookKey } from "@/lib/oldBook";
import { cohortFirstDay, cohortLectureUntil } from "@/lib/viewWindowServer";
import { dayLabelKo, extendOff, extendPatch } from "@/lib/viewWindow";
import { recordingDue } from "@/lib/homeworkFormat";
import { addClassFile, deleteClassFile, listClassFiles } from "@/lib/db";
import { fileTarget } from "@/lib/classFiles";
import { HW_PHOTO_MAX, fixBookNames, cleanPicks, requestItems } from "@/lib/homeworkFormat";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import {
  BOOKS, COURSES, PARTS, LECTURE_COURSES, DEPOSIT_MINUTES, YBM_ORDER_AMOUNT, CLASSROOM, booksFor, isAlt, isTimeSlot, slotsFor, TIME_SLOTS, calcAmount, youtubeId, todayKST,
  type CourseId, type Kind, type Part, type Pickup, type Status, type Track, PIN_LINK_UNTIL, deskMinDay, dayLabel, missionHasChat, HEARD_FROM, HEARD_ETC, isDeskPickup, canPickEarly, EARLY_PATH } from "@/lib/config";
import {
  createApplication, listApplications, deleteApplication, deleteApplications, getApplication, getApplications, addHomeworkSticker, deleteHomeworkSticker, saveHomeworkPhotos, saveHomeworkPost, rotateHomeworkPhoto, saveLeadNote, saveStudentNote, addHomeworkFeedback as saveHomeworkFeedback, setHomeworkReview, setFeedbackReply, setStudyFeatured, saveStudyProof, deleteStudyProof, listMyStudyProofs, saveHomeworkRequest, deleteHomeworkFeedback as dropHomeworkFeedback, listHomeworkPosts, addHomeworkPostPhotos as savePostPhotos, removeHomeworkPostPhoto as dropPostPhoto, setHomeworkStar, drawGift, getGiftDraw, saveGiftItem, deleteGiftItem, setGiftSent, type GiftDraw, deletePhotosBefore, findApplicationsByName, updateApplication, updateApplications, setSetting, addLecture, updateLecture, deleteLecture, currentCohort, roundFor, addAttendance, getSetting,
  appsByAccount, getLoginLink, saveLoginLink, linkAccount, deleteLoginLink, reserveStudentNo, getProspectByAccount, createProspect, updateProspect, specialRegistrationsOfProspect, listSpecialRegistrations, appsByStudentNos, updateExamResult, deleteExamResults, saveStudentProfile, listExamResults, listExams, upsertExamInfo, setExamPublished, type Application,
  reviewPassesFor, saveReviewPass,
  getReceiptCheck, findReceiptTwins, updateReceiptChecks, listReceiptChecks, dropReceiptImage,
  saveMission, type Mission, createYbmOrder, listYbmOrders, updateYbmOrders, setAttendanceState, listStamps, createNotice, updateNotice, deleteNotice, markNoticeRead, listTestResults, saveTestResult, saveTestOverride, setTestDouble, deleteTestOverride, listFaq, getFaq, createFaq, updateFaq, deleteFaq, createQuestion, updateQuestion, getQuestion, listAudios, getAudio, createAudioLink, setAudioOrder, deleteAudios, createSpecialMaterialLink, createSpecialLecture, createSpecialRegistration, updateOnsiteRegistrations, expireSpecialDeposits, updateDepositEvent, listDepositEvents, getSpecialRegistrationsFor, deleteSpecialLecture, deleteSpecialMaterial, deleteSpecialRegistration, getSpecialLecture, updateSpecialLecture, cleanupOrphanSpecialFiles,
} from "@/lib/db";
import { canWatch, isActive, loginApps } from "@/lib/access";
import { studyEligible } from "@/lib/study";
import { parseBankSms } from "@/lib/bankSms";
import { checkTestAnswer, earlyTestDay, testMonthOpen, testsForClassDay, type TestKind } from "@/lib/tests";
import { classDaysOf, planFor, takesTests } from "@/lib/dailyTests";
import { classDaysOf as calendarDaysOf } from "@/lib/classCalendar";
import { noticeIdentity } from "@/lib/noticeView";
import type { NoticeSection, NoticeTarget } from "@/lib/notices";
import { listAttendance } from "@/lib/db";
import { deskTimeError, nowKstMinute } from "@/lib/deskHours";
import { activeStudentApps } from "@/lib/student";
import { SCHEDULE_CLASSES, holidayKey, homeworkAssignmentDays, homeworkStampTime, isHomeworkStickerEligible, parseHolidays, parseSchoolDays, previousMonth, scheduleKey, scheduleClassFor, schoolDaysFor, shiftSchoolDays, type ScheduleClass } from "@/lib/schedule";
import { SPECIAL_CAPACITY, isMockSpecial, needsDeposit, onsiteTaken, specialRegistrationOpen, lateFor, specialWhen } from "@/lib/special";
import { MISSION_STEPS, studentMission, type MissionStep } from "@/lib/mission";
import { audioExpiresOn, autoCleanupAudios, isAudioBook, keepForNext } from "@/lib/audio";
import { cleanMaterialLink, cleanMaterialTitle } from "@/lib/materialLink";
import { classAppsFor, classCohortNow } from "@/lib/classCohort";
import { boardsFor, giftCode, kindText, klassText, studentKeyOf } from "@/lib/gifts";
import { giftWindowOpen } from "@/lib/stickerComplete";
import { planCohortMove } from "@/lib/cohortMove";
import { linkWaitingDeposit, settleWaitingDeposits } from "@/lib/deposits";
import { signupMonths } from "@/lib/signupMonthsServer";
import { expireUnpaid } from "@/lib/cancellations";
import { syncSpecialDrafts, weekdayKey } from "@/lib/specialDrafts";
import { saveTimetableData } from "@/lib/timetableServer";
import { inRange as timetableInRange, specialInMonth } from "@/lib/timetable";
import { chatCodeKey, chatUrlKey } from "@/lib/preCourse";
import { altFixResult, altTrackError, findPrevAlt, planBooks } from "@/lib/altContinue";
import { currentAltIssues } from "@/lib/altIssuesServer";
import { adjustedBooks } from "@/lib/manualLink";
import { safe } from "@/lib/safe";
import { isStudentNo, matchResult, numberForGroup } from "@/lib/mockScores";
import { cleanPhone, cleanReasons, cleanTarget } from "@/lib/profile";
import { myProfileState } from "@/lib/profileServer";
import { LINK_LATER_COOKIE } from "@/lib/profileServer";
import { cookies } from "next/headers";
import { ensureStudentNo, namesByStudentNo } from "@/lib/studentNumbers";
import { recordLogin } from "@/lib/loginActivity";
import { boardRows, dateLabel, defaultTitle, sessionNo, targetsOf, autoClassDay } from "@/lib/lectureBoard";
import { scheduleDays } from "@/lib/classCalendar";
import { receiptVerdict } from "@/lib/receipt/verdict";
import { OCR_CAP_KEY, OCR_SWITCH_KEY } from "@/lib/receipt/usage";
import {
  hashPin, checkPin, setStudent, clearStudent, getStudentIds, checkAdminPassword, setAdmin, isAdmin, clearAdmin,
  setAccount, getAccountId, getPendingLink, clearPendingLink, logoutAll,
  isViewOnly, setViewing, clearViewing,
} from "@/lib/auth";
import { isProvider, isSignupNext, loginModeOf, parseAdminLogins, planLink, safeNext, pinLoginAllowed } from "@/lib/socialLogin";
import { loginSetup } from "@/lib/socialServer";
import { allow } from "@/lib/rateLimit";
import { parsePromo, promoFor, promoNames, PROMO_KEY } from "@/lib/promo";
import { randomUUID } from "crypto";

export type FormState = { error?: string; ok?: string };

// 강사가 '학생 화면으로 보기' 중일 때 학생 쪽 기록을 바꾸려 하면 보여요
const VIEW_ONLY = "학생 화면 미리보기 중이라 저장하지 않았어요 (보기 전용)";

const clean = (v: FormDataEntryValue | null) => String(v ?? "").trim().slice(0, 200);
const largeField = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim().slice(0, 6000);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// 한글 이름 사이 띄어쓰기는 지워서 같은 학생이 다른 이름으로 저장되지 않게 해요.
function normName(raw: string) {
  const name = raw.replace(/\s+/g, " ").trim();
  return /^[가-힣 ]+$/.test(name) ? name.replace(/ /g, "") : name;
}

// 로그인할 때는 띄어 쓴 이름과 붙여 쓴 이름을 모두 찾아요 (예전 신청 대비).
async function findByName(raw: string) {
  const names = [...new Set([raw, normName(raw)])];
  return (await Promise.all(names.map(findApplicationsByName))).flat();
}

function validCohort(value: string) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

function validScheduleClass(value: string): value is ScheduleClass {
  return Object.hasOwn(SCHEDULE_CLASSES, value);
}

// ── 교재 신청 ─────────────────────────────────
export async function submitApplication(_: FormState, fd: FormData): Promise<FormState> {
  const kind = clean(fd.get("kind")) as Kind;
  const course = clean(fd.get("course")) as CourseId;
  const pickup = (kind === "onsite" ? "classroom" : clean(fd.get("pickup"))) as Pickup;
  const track = clean(fd.get("track")) as Track;
  // 수강 월: 학생이 신청서에서 고른 달 (오늘 고를 수 있는 달만 받아요)
  const cohort = clean(fd.get("cohort"));
  if (!(await signupMonths()).some((m) => m.cohort === cohort)) return { error: "몇 월 수업인지 다시 골라 주세요." };
  const name = normName(clean(fd.get("name")));
  const phone = clean(fd.get("phone")).replace(/[^0-9]/g, "");
  const depositor = clean(fd.get("depositor")) || name;
  const address = clean(fd.get("address"));
  const addressDetail = clean(fd.get("address_detail")).slice(0, 100); // 상세주소는 따로도 저장 (택배 칸별 복사, SQL 41)
  // 불라방 현장(데스크) 수령 희망 날짜·시간 (미리 준비할 수 있게)
  const early = kind === "onsite" && clean(fd.get("early")) === "1"; // 첫날 못 오는 현장 학생의 데스크 미리 수령 (문자 링크)
  const deskPickup = (kind === "online" && pickup === "classroom") || early;
  const pickupDate = clean(fd.get("pickup_date"));
  const pickupTime = clean(fd.get("pickup_time"));
  const pin = clean(fd.get("pin"));
  const slot = clean(fd.get("slot"));
  // 구글·카카오만 방식: 비밀번호 칸이 없고, 로그인한 학생 번호(account_id)로 신청이 묶여요
  // 카카오·구글로 로그인한 학생은('둘 다' 방식 포함) 비밀번호 없이 학생 번호(account_id)로 신청해요
  const loginMode = (await loginSetup()).mode;
  const accountId = loginMode !== "pin" ? await getAccountId() : null;
  if (loginMode === "social" && !accountId) return { error: "먼저 카카오 또는 구글로 로그인해 주세요." };
  const social = !!accountId;

  if (!["onsite", "online"].includes(kind)) return { error: "수강 형태를 선택해 주세요." };
  if (!Object.hasOwn(COURSES, course)) return { error: "수강 신청한 반을 선택해 주세요." };
  if (!COURSES[course].tracks.includes(track)) return { error: "수강 과정을 선택해 주세요." };
  if (!isTimeSlot(slot) || !slotsFor(cohort, { course, track }).includes(slot)) return { error: "수강 시간을 선택해 주세요." };
  if (!["classroom", "delivery"].includes(pickup)) return { error: "교재 수령 방법을 선택해 주세요." };
  if (!/^[가-힣a-zA-Z ]{2,20}$/.test(name)) return { error: "이름을 한글 또는 영문으로 정확히 입력해 주세요." };
  if (!/^01[0-9]{8,9}$/.test(phone)) return { error: "휴대폰 번호를 정확히 입력해 주세요. (예: 010-1234-5678)" }; // 현장도 받아요 (2026-12-31 Vella: 동명이인 구분)
  if (deskPickup && (!/^\d{4}-\d{2}-\d{2}$/.test(pickupDate) || pickupDate < todayKST())) return { error: "교재 받을 날짜를 오늘 이후로 골라 주세요." };
  if (deskPickup) {
    const minDay = deskMinDay(cohort, todayKST(), await cohortFirstDay(cohort).catch(() => null));
    if (pickupDate < minDay) return { error: `${Number(cohort.slice(5))}월 교재는 ${dayLabel(minDay)}부터 받을 수 있어요(개강 일주일 전부터). 그날 이후로 골라 주세요.` };
  }
  if (deskPickup && !/^([01]\d|2[0-3]):[0-5]\d$/.test(pickupTime)) return { error: "교재 받을 시간을 골라 주세요." };
  const deskClosed = deskPickup ? deskTimeError(pickupDate, pickupTime, nowKstMinute()) : null; // 학원 운영시간 (lib/deskHours.ts)
  if (deskClosed) return { error: deskClosed };
  if (pickup === "delivery" && address.length < 10) return { error: "택배 받을 주소를 입력해 주세요." };
  if (!social && !/^\d{4}$/.test(pin)) return { error: "강의실 비밀번호를 숫자 4자리로 정해 주세요." };
  if (!social && pin !== clean(fd.get("pin2"))) return { error: "비밀번호 확인이 맞지 않아요. 같은 숫자 4자리를 두 번 입력해 주세요." };
  if (!fd.get("ybm_registered")) return { error: "YBM 학원 수강 등록을 먼저 마쳐 주세요. (등록했다면 체크)" };
  if (!fd.get("agree")) return { error: "필독 사항 확인에 체크해 주세요." };

  // YBM 수강증 (신청서 맨 위에서 올린 것): 수강증과 같은 반·형태인지, 이름이 같은지, 다른 학생이 같은 수강증을 썼는지 (lib/receipt/verdict.ts)
  const receipt = await getReceiptCheck(clean(fd.get("receipt_id")));
  if (!receipt || receipt.status !== "read" || Date.parse(receipt.created_at) < Date.now() - 6 * 3600 * 1000) {
    return { error: "YBM 수강증을 신청서 맨 위에서 다시 올려 주세요." };
  }
  const twins = await findReceiptTwins(receipt.image_hash, receipt.captured_at);
  const twinNames = (await getApplications(twins.flatMap((c) => (c.application_id ? [c.application_id] : [])))).map((a) => a.name);
  const verdict = receiptVerdict(receipt, { cohort, course, track, slot, kind, name }, !!fd.get("receipt_override"), twinNames);
  if ("error" in verdict) return { error: verdict.error };

  // 격일반 두 달째·이어듣기는 서버가 지난달 기록(같은 이름·비밀번호·반·격일반·납부 완료)으로 판단해요
  const plan = await applicationPlan({ cohort, course, track, pickup, name, pin, wantContinuing: !!fd.get("continuing"), accountId });
  if (plan.error) return { error: plan.error };
  const { continuing, books } = plan;

  await safe("expireUnpaid", () => expireUnpaid(Date.now()), null); // 30분 지난 입금 대기는 취소돼서 아래 중복 검사에서 빠져요 (다시 신청 가능)
  // 같은 달에 같은 이름 + 같은 비밀번호(구글·카카오만 방식은 같은 학생 번호)로 이미 낸 신청이 있으면 새로 만들지 않고 그 신청 화면으로 보내요.
  // 이름이 같아도 비밀번호가 다르면 동명이인으로 보고 새로 받아요.
  const sameStudent = accountId ? await appsByAccount(accountId) : (await findByName(name)).filter((a) => checkPin(pin, a.pin_hash));
  const mine = sameStudent.filter(isActive);
  // 이미 구글·카카오로 연결한 학생이 이름+비밀번호로 새 달을 신청하면 같은 학생 번호를 이어 붙여요
  const account = accountId ?? mine.find((a) => a.account_id)?.account_id ?? null;
  const existing = mine.find((a) => a.cohort === cohort);
  if (existing) {
    await setStudent(mine.map((a) => a.id));
    // 이미 신청한 현장 학생이 미리 받기 링크로 또 내면: 새로 만들지 않고 '날짜 고르기' 화면으로 (2026-12-28 Vella: 학생이 직접)
    if (early && canPickEarly(existing)) redirect(EARLY_PATH);
    redirect(`/my/${existing.id}?again=1`);
  }
  // 개인번호 6자리: 같은 학생(같은 이름+비밀번호 또는 같은 카카오·구글 계정)의 예전 신청 번호를 그대로, 없으면 새로 (만들지 못해도 신청은 받고 나중에 채워요)
  // 특강으로 먼저 온 비수강생(같은 카카오·구글 계정)이면 그때 받은 번호를 이어서 써요 (모의고사 성적이 그대로 이어져요)
  const guestNo = account ? (await safe("guestNo", () => getProspectByAccount(account), null))?.student_no ?? null : null;
  const studentNo = numberForGroup(sameStudent) ?? guestNo ?? (await safe("reserveStudentNo", () => reserveStudentNo(), null));

  const discount = await bookDiscount({ name, cohort, course }); // 후기 이벤트 할인 (서버가 다시 확인)
  const amount = calcAmount(books, pickup, discount);
  const id = await createApplication({
    cohort,
    kind,
    course,
    track,
    continuing,
    slot,
    books,
    pickup,
    name,
    phone,
    depositor,
    address: pickup === "delivery" ? address : null,
    address_detail: pickup === "delivery" && addressDetail ? addressDetail : null,
    pickup_date: deskPickup ? pickupDate : null,
    pickup_time: deskPickup ? pickupTime : null,
    amount,
    ...(discount ? { discount } : {}),
    pin_hash: social ? null : hashPin(pin),
    ...(account ? { account_id: account } : {}),
    receipt_status: verdict.status,
    ...(studentNo ? { student_no: studentNo } : {}),
  });
  // 수강증 기록을 신청서에 연결해요. 자동 확인이면 사진과 이름 확인용 원문을 바로 지워요.
  if (verdict.status === "auto") await safe("dropReceiptImage", () => dropReceiptImage(receipt.id, receipt.image_path), undefined);
  await updateReceiptChecks([receipt.id], {
    application_id: id,
    status: verdict.status,
    reasons: verdict.reasons,
    ocr_text: verdict.status === "auto" ? null : receipt.ocr_text,
    decided_at: verdict.status === "auto" ? new Date().toISOString() : null,
  });
  // 학생 정보에도 적어 둬요 (내 정보 · 학생 명단 · 계정 합치기 안내)
  if (studentNo) await safe("apply.phone", () => saveStudentProfile(studentNo, { phone }), undefined);
  // 신청서보다 먼저 온 입금이 있으면 바로 연결해서 납부 확인해요
  await linkWaitingDeposit({ kind: "app", id, depositor, amount });
  await setStudent(social ? [...mine.map((a) => a.id), id] : [id]); // 신청하면 바로 강의실 로그인 상태
  redirect(`/my/${id}`);
}

// 신청 전에 서버 판단으로 교재·금액·안내를 미리 계산해요 (확인 창에서 보여줘요)
// accountId가 있으면(구글·카카오만 방식) 같은 학생 번호의 지난달 신청으로, 없으면 이름 + 비밀번호로 찾아요
async function applicationPlan(p: { cohort: string; course: CourseId; track: Track; pickup: Pickup; name: string; pin: string; wantContinuing: boolean; accountId: string | null }) {
  const found = !isAlt(p.track) ? [] : p.accountId ? await appsByAccount(p.accountId) : /^\d{4}$/.test(p.pin) ? await findByName(p.name) : [];
  const prev = isAlt(p.track) ? findPrevAlt(found, (a) => !!p.accountId || checkPin(p.pin, a.pin_hash), p.cohort, p.course) : null;
  const error = altTrackError(prev, p.track);
  const books = planBooks({ course: p.course, track: p.track, pickup: p.pickup, round: await roundFor(p.cohort), prev, wantContinuing: p.wantContinuing, social: !!p.accountId });
  return { ...books, error, secondMonth: !!prev };
}

// 후기 이벤트 교재비 할인 (lib/promo.ts): 명단에 있는 이름 + 그 달 + 그 반, 한 달에 한 번
async function bookDiscount(a: { name: string; cohort: string; course: CourseId }): Promise<number> {
  const promo = parsePromo(await getSetting(PROMO_KEY));
  if (!promoFor(promo, a)) return 0;
  const used = (await findByName(a.name)).some((x) => isActive(x) && x.cohort === a.cohort && (x.discount ?? 0) > 0);
  return promoFor(promo, a, used);
}

// 신청서: 이름·반이 정해지면 할인 금액만 돌려줘요 (카카오·구글 로그인한 학생만 · 명단은 보내지 않아요)
export async function checkBookPromo(name: string, cohort: string, course: string): Promise<number> {
  if ((await loginSetup()).mode !== "pin" && !(await getAccountId())) return 0;
  if (typeof name !== "string" || name.length > 40 || !Object.hasOwn(COURSES, course)) return 0;
  return safe("bookDiscount", () => bookDiscount({ name: normName(name.trim()), cohort, course: course as CourseId }), 0);
}

export async function savePromo(fd: FormData) {
  if (!(await isAdmin())) return;
  const promo = { cohort: clean(fd.get("cohort")), course: clean(fd.get("course")) as CourseId, amount: Number(clean(fd.get("amount"))), names: promoNames(clean(fd.get("names"))) };
  if (parsePromo(JSON.stringify(promo))) await setSetting(PROMO_KEY, JSON.stringify(promo));
  revalidatePath("/admin");
}

export async function previewApplication(fd: FormData): Promise<{ error?: string; books?: string[]; amount?: number; discount?: number; continuing?: boolean; notice?: string | null; secondMonth?: boolean }> {
  const kind = clean(fd.get("kind")) as Kind;
  const course = clean(fd.get("course")) as CourseId;
  const track = clean(fd.get("track")) as Track;
  const pickup = (kind === "onsite" ? "classroom" : clean(fd.get("pickup"))) as Pickup;
  const cohort = clean(fd.get("cohort"));
  if (!Object.hasOwn(COURSES, course) || !COURSES[course].tracks.includes(track) || !/^\d{4}-\d{2}$/.test(cohort)) return { error: "반·과정·수강 월을 다시 골라 주세요." };
  const accountId = (await loginSetup()).mode !== "pin" ? await getAccountId() : null;
  const plan = await applicationPlan({ cohort, course, track, pickup, name: normName(clean(fd.get("name"))), pin: clean(fd.get("pin")), wantContinuing: !!fd.get("continuing"), accountId });
  if (plan.error) return { error: plan.error };
  const discount = await bookDiscount({ name: normName(clean(fd.get("name"))), cohort, course });
  return { books: plan.books.map((b) => BOOKS[b]), amount: calcAmount(plan.books, pickup, discount), discount, continuing: plan.continuing, notice: plan.notice, secondMonth: plan.secondMonth };
}

// ── 학생 강의실 로그인 ──────────────────────────
export async function studentLogin(_: FormState, fd: FormData): Promise<FormState> {
  const name = clean(fd.get("name"));
  const pin = clean(fd.get("pin"));
  if (!name || !/^\d{4}$/.test(pin)) return { error: "이름과 비밀번호 4자리를 입력해 주세요." };
  // 환불·삭제된 수강생은 로그인할 수 없어요.
  after(() => safe("expireUnpaid", () => expireUnpaid(), null)); // 30분 지난 입금 대기 자동 취소는 응답 뒤에 (로그인은 기다리지 않아요)
  const result = loginApps(await findByName(name), (a) => checkPin(pin, a.pin_hash));
  if (result.cancelledId) redirect(`/my/${result.cancelledId}`); // 취소된 신청만 있으면 취소 안내 화면으로
  if (!result.apps) {
    await sleep(800);
    return { error: result.error };
  }
  // 옮겨 가는 기간('둘 다'): 이름+비밀번호 로그인은 지난 기수 수강생만 (2026-11-30 Vella: 11월 학생만, 12월 학생은 카카오·구글)
  if ((await loginSetup()).mode === "both" && !pinLoginAllowed(result.apps, await currentCohort())) {
    return { error: "이번 달 수강생은 카카오 또는 구글로 로그인해 주세요. (처음 한 번만 이름·비밀번호로 내 신청과 연결돼요)" };
  }
  await setStudent(result.apps.map((a) => a.id));
  await safe("recordLogin.pin", () => recordLogin(result.apps!, "pin"), undefined); // 학생 명단: 마지막 로그인(이름+비밀번호)
  const next = clean(fd.get("next"));
  if (next === "/check" || next.startsWith("/check?") || next === "/class" || next === "/class/scores" || next === "/mission" || next === "/faq") redirect(next);
  // 정해진 화면이 없으면 /go: '내 정보'(휴대폰·목표 점수·공부 이유)가 남았으면 그 화면, 아니면 이번 달 수강생은 첫 화면·그 외 강의실
  redirect("/go");
}

// ── 구글·카카오 로그인: 처음 한 번 '내 신청 찾기' ─────────────
// 이름 + 비밀번호가 맞는 신청(환불·취소 포함 기록 전부)을 이 구글·카카오 계정의 학생 번호로 묶어요.
export async function linkWithPin(_: FormState, fd: FormData): Promise<FormState> {
  const pending = await getPendingLink();
  if (!pending) return { error: "시간이 지났어요. 구글·카카오 로그인 버튼을 다시 눌러 주세요." };
  const name = clean(fd.get("name"));
  const pin = clean(fd.get("pin"));
  if (todayKST() > PIN_LINK_UNTIL) return { error: "이름+비밀번호 연결 기간이 끝났어요. Vella쌤에게 알려 주세요." };
  if (!name || !/^\d{4}$/.test(pin)) return { error: "이름과 비밀번호 4자리를 입력해 주세요." };
  if (!allow(`link:${pending.p}:${pending.sub}`, 10, 10 * 60 * 1000)) return { error: "여러 번 틀렸어요. 10분 뒤에 다시 해 주세요." };
  const found = await findByName(name);
  const result = loginApps(found, (a) => checkPin(pin, a.pin_hash));
  if (!result.apps) {
    await sleep(800);
    return { error: result.error };
  }
  const link = await getLoginLink(pending.p, pending.sub);
  const plan = planLink(found.filter((a) => checkPin(pin, a.pin_hash)), link?.account_id ?? null, randomUUID);
  await linkAccount(plan.accountId, plan.attach, plan.merge);
  await saveLoginLink({ provider: pending.p, subject: pending.sub, account_id: plan.accountId, email: pending.email, nickname: pending.nick, photo_url: pending.photo ?? null });
  await clearPendingLink();
  await setAccount(plan.accountId);
  const linkedApps = (await appsByAccount(plan.accountId)).filter(isActive);
  await setStudent(linkedApps.map((a) => a.id));
  await safe("recordLogin.firstLink", () => recordLogin(linkedApps, pending.p), undefined);
  redirect(safeNext(clean(fd.get("next"))));
}

// 아직 신청한 적이 없는 학생: 새 학생 번호를 만들고 신청서로 보내요
export async function startFresh(fd: FormData) {
  const pending = await getPendingLink();
  const next = safeNext(clean(fd.get("next")));
  if (!pending) redirect("/guide");
  const link = await getLoginLink(pending.p, pending.sub);
  const accountId = link?.account_id ?? randomUUID();
  await saveLoginLink({ provider: pending.p, subject: pending.sub, account_id: accountId, email: pending.email, nickname: pending.nick, photo_url: pending.photo ?? null });
  await clearPendingLink();
  await setAccount(accountId);
  redirect(isSignupNext(next) ? next : "/guide");
}

// 둘러보러 온 방문자: 연결 대기를 지우고 소개 첫 화면으로
export async function browseOnly() {
  await clearPendingLink();
  redirect("/?home=1");
}

export async function cancelLink() {
  await clearPendingLink();
  redirect("/login");
}

export async function studentLogout() {
  await logoutAll(); // 이름+비밀번호 · 카카오·구글 · 관리자 로그인이 모두 풀려요
  redirect("/");
}

// ── 강사 ↔ 학생 화면 ───────────────────────────
// 학생 통합 화면 [이 학생 화면으로 보기]: 그 학생 화면을 보기 전용으로 열어요 (4시간 뒤 자동으로 풀려요)
export async function viewAsStudent(fd: FormData) {
  if (!(await isAdmin())) return;
  const id = clean(fd.get("app_id"));
  const [app] = await getApplications([id]);
  if (!app) return;
  await setViewing(app.id, app.name);
  redirect("/go"); // 이번 달 수강생이면 학생 첫 화면(대시보드), 아니면 강의실 (lib/zones.ts)
}
// 보기 전용 끝내기 → 그 학생 통합 화면으로 돌아가요
export async function stopViewing(fd: FormData) {
  const id = clean(fd.get("app_id"));
  await clearViewing();
  redirect(id && (await isAdmin()) ? `/admin/students/${id}` : "/admin");
}

// ── 관리자 ─────────────────────────────────────
export async function login(_: FormState, fd: FormData): Promise<FormState> {
  if (!checkAdminPassword(clean(fd.get("password")))) {
    await sleep(800);
    return { error: "비밀번호가 맞지 않아요." };
  }
  await setAdmin();
  redirect("/admin");
}

// 관리자 알림: 새 신청을 확인했어요 → 이 시각 이후 신청만 "새 신청"으로 보여요
export async function markAppsSeen() {
  if (!(await isAdmin())) return;
  await setSetting("admin_seen_apps_at", new Date().toISOString());
  revalidatePath("/admin", "layout");
}

export async function logout() {
  await logoutAll(); // 관리자도 학생 쪽 로그인까지 모두 풀어요
  redirect("/admin");
}

export async function changeStatus(fd: FormData) {
  if (!(await isAdmin())) return;
  const status = clean(fd.get("status")) as Status;
  if (!["pending", "paid", "shipped", "refunded"].includes(status)) return;
  const id = clean(fd.get("id"));
  await updateApplication(id, { status });
  if (status === "refunded") {
    // 환불하면 아직 입금 전인 현장 특강 신청은 자동 취소해요. (입금한 보증금은 관리자 알림으로 돌려줘요)
    const waiting = (await getSpecialRegistrationsFor([id])).filter((r) => r.mode === "onsite" && (r.deposit === "pending" || r.deposit === "review"));
    await updateOnsiteRegistrations(waiting.map((r) => r.id), { deposit: "cancelled" });
    revalidatePath("/admin/special");
  }
  revalidatePath("/admin");
}

// 관리자: 수강 환불자의 특강 보증금을 돌려줬어요 (여러 명 한 번에)
export async function markDepositRefunded(fd: FormData) {
  if (!(await isAdmin())) return;
  const ids = fd.getAll("ids").map(clean).filter(Boolean);
  await updateOnsiteRegistrations(ids, { deposit: "cancelled", deposit_refunded_at: new Date().toISOString() });
  revalidatePath("/admin/special");
  revalidatePath("/admin", "layout");
}

export async function resetPin(fd: FormData) {
  if (!(await isAdmin())) return;
  const pin = clean(fd.get("pin"));
  if (!/^\d{4}$/.test(pin)) return;
  await updateApplication(clean(fd.get("id")), { pin_hash: hashPin(pin) });
  revalidatePath("/admin");
}

// [신청 관리] 수강증 다시 요청 (2026-12-01): 엉뚱한 화면을 올린 학생에게 '안내된 수강증 확인 후 재업로드'를 띄워요.
// 학생 강의실·첫 화면 맨 위 빨간 카드 → /class/receipt 에서 다시 올리면 자동 확인(반이 같을 때) 또는 선생님 확인.
export async function askReceiptAgain(fd: FormData) {
  if (!(await isAdmin())) return;
  const ids = fd.getAll("receipt_ids").map(clean).filter(Boolean);
  const checks = (await listReceiptChecks("review")).filter((c) => ids.includes(c.id));
  await updateApplications(checks.flatMap((c) => (c.application_id ? [c.application_id] : [])), { receipt_status: "retry" });
  revalidatePath("/admin", "layout");
  revalidatePath("/class");
}

// 학생: 수강증 다시 제출. 신청한 반과 수강증이 같으면 자동 확인, 이름이 흐리면 선생님 확인, 반이 다르면 안내.
export async function resubmitReceipt(appId: string, receiptId: string): Promise<{ error?: string } | void> {
  if (await isViewOnly()) return { error: "보기 전용 화면에서는 제출할 수 없어요." };
  const ids = await getStudentIds();
  const [app] = ids.includes(appId) ? await getApplications([appId]) : [];
  if (!app || app.receipt_status !== "retry" || !app.slot) return { error: "다시 로그인한 뒤 시도해 주세요." };
  const receipt = await getReceiptCheck(receiptId);
  if (!receipt || receipt.status !== "read" || Date.parse(receipt.created_at) < Date.now() - 6 * 3600 * 1000) return { error: "수강증을 다시 올려 주세요." };
  const twins = (await findReceiptTwins(receipt.image_hash, receipt.captured_at)).filter((c) => c.application_id !== app.id);
  const twinNames = (await getApplications(twins.flatMap((c) => (c.application_id ? [c.application_id] : [])))).map((a) => a.name);
  const verdict = receiptVerdict(receipt, { cohort: app.cohort, course: app.course, track: app.track, slot: app.slot, kind: app.kind, name: app.name }, false, twinNames);
  if ("error" in verdict) return { error: verdict.error.includes("다른 반") ? `${verdict.error} 반을 바꿔야 하면 Vella쌤에게 알려 주세요.` : verdict.error };
  if (receipt.outcome !== "match") return { error: "수강증을 또렷이 읽지 못했어요. 수강증 화면만 보이게 다시 캡처해서 올려 주세요." };
  // 예전(엉뚱한) 수강증 기록은 처리 완료로 닫고, 새 수강증을 신청에 연결해요
  const old = (await listReceiptChecks("review")).filter((c) => c.application_id === app.id);
  await updateReceiptChecks(old.map((c) => c.id), { status: "approved", decided_at: new Date().toISOString() });
  if (verdict.status === "auto") await safe("dropReceiptImage", () => dropReceiptImage(receipt.id, receipt.image_path), undefined);
  await updateReceiptChecks([receipt.id], { application_id: app.id, status: verdict.status, reasons: verdict.status === "auto" ? [] : ["수강증 다시 올림", ...verdict.reasons], ocr_text: verdict.status === "auto" ? null : receipt.ocr_text, decided_at: verdict.status === "auto" ? new Date().toISOString() : null });
  await updateApplications([app.id], { receipt_status: verdict.status });
  revalidatePath("/class");
  revalidatePath("/admin", "layout");
  redirect(`/class/receipt?done=${verdict.status}`);
}

// [신청 관리] 수강증 확인: 선생님이 수강증과 신청 반을 비교하고 [확인했어요] (반이 틀리면 먼저 [관리]에서 반을 고쳐요)
// 확인한 수강증 사진·원문은 7일 뒤 자동으로 지워요(purgeReceipts).
export async function approveReceipts(fd: FormData) {
  if (!(await isAdmin())) return;
  const ids = fd.getAll("receipt_ids").map(clean).filter(Boolean);
  const checks = (await listReceiptChecks("review")).filter((c) => ids.includes(c.id));
  if (checks.length === 0) return;
  await updateReceiptChecks(checks.map((c) => c.id), { status: "approved", decided_at: new Date().toISOString() });
  await updateApplications(checks.flatMap((c) => (c.application_id ? [c.application_id] : [])), { receipt_status: "approved" });
  revalidatePath("/admin", "layout");
}

// [신청 관리] 수강증 자동 읽기 켜기·끄기 · 한 달 상한 (무료 요금제 계산 시간 보호)
export async function saveReceiptOcr(fd: FormData) {
  if (!(await isAdmin())) return;
  const on = clean(fd.get("on"));
  if (on === "on" || on === "off") await setSetting(OCR_SWITCH_KEY, on === "off" ? "off" : "");
  if (fd.has("cap")) {
    const cap = Number(clean(fd.get("cap")));
    if (Number.isInteger(cap) && cap >= 0 && cap <= 3000) await setSetting(OCR_CAP_KEY, String(cap));
  }
  revalidatePath("/admin", "layout");
}

// '이번 달 할 일': 다음 달 수업일을 확인했어요
export async function confirmSchedule(fd: FormData) {
  if (!(await isAdmin())) return;
  const cohort = clean(fd.get("cohort"));
  if (!/^\d{4}-\d{2}$/.test(cohort)) return;
  const undo = !!clean(fd.get("undo"));
  await setSetting(`schedule_confirmed:${cohort}`, undo ? "" : "1");
  // 수업일을 확인하면 특강 요일에 맞춰 그 기수 특강 초안 2개를 만들어요 (공개 전에는 학생에게 안 보여요)
  if (!undo) await syncSpecialDrafts(cohort);
  revalidatePath("/admin", "layout");
}

// [수업일 설정] 특강 요일 (금 5 / 토 6 / 비우기). 수업일을 이미 확인했으면 초안을 바로 만들거나 날짜를 옮겨요.
export async function setSpecialWeekday(fd: FormData) {
  if (!(await isAdmin())) return;
  const cohort = clean(fd.get("cohort"));
  const w = clean(fd.get("weekday"));
  if (!/^\d{4}-\d{2}$/.test(cohort) || !["", "5", "6"].includes(w)) return;
  await setSetting(weekdayKey(cohort), w);
  if (w && (await getSetting(`schedule_confirmed:${cohort}`)) === "1") await syncSpecialDrafts(cohort);
  revalidatePath("/admin", "layout");
}

// [특강 관리] 초안 공개 (개별·여러 개)
export async function publishSpecials(fd: FormData) {
  if (!(await isAdmin())) return;
  for (const id of fd.getAll("ids").map(clean).filter(Boolean)) await updateSpecialLecture(id, { published: true });
  revalidatePath("/admin", "layout");
  revalidatePath("/special");
  revalidatePath("/");
}

// '이번 달 할 일': 이번 달 환불 학생을 단톡방에서 내보냈어요
export async function markChatKicked() {
  if (!(await isAdmin())) return;
  const running = await classCohortNow();
  const ids = (await listApplications()).filter((a) => a.cohort === running && a.status === "refunded").map((a) => a.id);
  await setSetting(`chat_kicked:${running}`, ids.join(","));
  revalidatePath("/admin");
}

// 학생 로그인 방식 (이름+비밀번호만 / 둘 다 / 구글·카카오만)
export async function saveLoginMode(fd: FormData) {
  if (!(await isAdmin())) return;
  await setSetting("login_mode", loginModeOf(clean(fd.get("login_mode"))));
  await setSetting("login_mode_schedule", ""); // 직접 고르면 예약 전환은 지워요 (문제가 생기면 바로 되돌릴 수 있게)
  revalidatePath("/", "layout");
}

// 학생 통합 화면: 구글·카카오 연결 끊기 (폰을 바꿨거나 다른 사람 계정으로 잘못 연결했을 때)
export async function unlinkLogin(fd: FormData) {
  if (!(await isAdmin())) return;
  const provider = clean(fd.get("provider"));
  const subject = clean(fd.get("subject"));
  if (isProvider(provider) && subject) await deleteLoginLink(provider, subject);
  revalidatePath(`/admin/students/${clean(fd.get("id"))}`);
}

// 관리자 구글·카카오 계정 빼기 (관리 화면 '관리자 로그인 계정')
export async function removeAdminLogin(fd: FormData) {
  if (!(await isAdmin())) return;
  const p = clean(fd.get("provider"));
  const sub = clean(fd.get("subject"));
  const list = parseAdminLogins(await getSetting("admin_logins"));
  await setSetting("admin_logins", JSON.stringify(list.filter((x) => !(x.p === p && x.sub === sub))));
  revalidatePath("/admin");
}

export async function saveSettings(fd: FormData) {
  if (!(await isAdmin())) return;
  await setSetting("bank_account", clean(fd.get("bank_account")));
  const c = clean(fd.get("current_cohort"));
  // 현재 모집 기수: 관리 화면 기본 표시용. 비우면 신청서 수강 월 규칙대로 자동
  if (/^\d{4}-\d{2}$/.test(c) || (fd.has("current_cohort") && c === "")) await setSetting("current_cohort", c);
  // 강의실 단톡방 (오픈채팅 링크·참여코드). 참여코드를 바꾸면 바꾼 날을 남겨 '이번 달 할 일'에서 확인해요.
  // 벨라토익 카톡 채널 주소 (선물 결과 카드의 [카톡 채널 열기] 버튼)
  if (fd.has("kakao_channel_url")) {
    const ch = clean(fd.get("kakao_channel_url"));
    if (!ch || /^https:\/\//.test(ch)) await setSetting("kakao_channel_url", ch);
  }
  // 교재 신청서의 'YBM 수강증 불러오는 방법' ② 메뉴 위치 (예: YBM어학원 앱 → 마이페이지 → 수강증)
  if (fd.has("receipt_menu")) await setSetting("receipt_menu", clean(fd.get("receipt_menu")).slice(0, 80));
  // 단톡방은 달마다 새로 열어요 (2026-11-28 Vella): 기본 설정의 달마다 칸 → settings chat_url:기수 · chat_code:기수
  for (const key of fd.keys()) {
    const m = /^chat_url__(\d{4}-\d{2})$/.exec(key);
    if (!m) continue;
    const chatUrl = clean(fd.get(key));
    if (!chatUrl || /^https:\/\//.test(chatUrl)) await setSetting(chatUrlKey(m[1]), chatUrl);
    await setSetting(chatCodeKey(m[1]), clean(fd.get(`chat_code__${m[1]}`)).slice(0, 20));
  }
  // 교재 회차는 여기서 저장하지 않아요 (모집 기수를 바꾸며 저장하면 다른 기수 회차를 덮어쓰던 문제). [회차 저장]에서 따로.
  const cafeLink = clean(fd.get("cafe_homework_url"));
  if (!cafeLink) await setSetting("cafe_homework_url", "");
  else {
    try {
      const url = new URL(cafeLink);
      if (url.protocol === "https:" && ["cafe.naver.com", "m.cafe.naver.com", "naver.me"].includes(url.hostname)) {
        await setSetting("cafe_homework_url", url.toString());
      }
    } catch {
      // 잘못된 주소는 기존 주소를 유지해요.
    }
  }
  // 첫 수업 미션 링크 (비워두면 미션 화면에서 버튼이 숨겨져요)
  for (const key of ["cafe_url", "blog_url", "study_board_url"]) {
    const value = clean(fd.get(key));
    try {
      if (!value || new URL(value).protocol === "https:") await setSetting(key, value);
    } catch {
      // 잘못된 주소는 기존 주소를 유지해요.
    }
  }
  revalidatePath("/admin");
  revalidatePath("/mission");
}

export async function saveSchoolSchedule(fd: FormData) {
  if (!(await isAdmin())) return;
  const cohort = clean(fd.get("cohort"));
  const klass = clean(fd.get("klass"));
  if (!validCohort(cohort) || !validScheduleClass(klass)) return;
  const holidays = parseHolidays(largeField(fd, "holidays"), cohort);
  const days = parseSchoolDays(largeField(fd, "days"), cohort).filter((day) => !holidays[day]);
  await Promise.all([
    setSetting(scheduleKey(cohort, klass), JSON.stringify(days)),
    setSetting(holidayKey(cohort), JSON.stringify(holidays)),
  ]);
  revalidatePath("/admin/schedule");
  revalidatePath("/class");
}

// [일정표] 한 장 저장: 날짜마다 월수반·화목반 → 7개 반 수업일, 공휴일, 특강 날짜(공개 전 초안 맞추기) (lib/timetableServer.ts)
export async function saveTimetable(fd: FormData) {
  if (!(await isAdmin())) return;
  const cohort = clean(fd.get("cohort"));
  if (!validCohort(cohort)) return;
  const json = (key: string): unknown => { try { return JSON.parse(largeField(fd, key)); } catch { return null; } };
  const rawMarks = json("marks");
  const marks: Record<string, "mw" | "tt"> = {};
  if (rawMarks && typeof rawMarks === "object" && !Array.isArray(rawMarks)) {
    for (const [d, m] of Object.entries(rawMarks)) {
      const w = new Date(`${d}T00:00:00Z`).getUTCDay();
      if (timetableInRange(d, cohort) && w >= 1 && w <= 5 && (m === "mw" || m === "tt")) marks[d] = m; // 앞달 말·다음 달 초도 돼요
    }
  }
  // 특강: [{ date, title }] — 그 달 안 날짜만, 한 달 2개까지
  const rawSpecials = json("specials");
  const picks = (Array.isArray(rawSpecials) ? rawSpecials : [])
    .filter((p): p is { date: string; title: string } => !!p && typeof p === "object" && typeof p.date === "string" && typeof p.title === "string")
    .filter((p) => specialInMonth(p.date, cohort) && p.title.trim())
    .slice(0, 2)
    .map((p) => ({ date: p.date, title: p.title.trim().slice(0, 60) }));
  const result = await saveTimetableData(cohort, marks, picks);
  revalidatePath("/", "layout");
  redirect(`/admin/schedule?cohort=${cohort}&saved=1${result.kept ? `&kept=${result.kept}` : ""}`);
}

export async function copyPreviousSchedule(fd: FormData) {
  if (!(await isAdmin())) return;
  const cohort = clean(fd.get("cohort"));
  const klass = clean(fd.get("klass"));
  if (!validCohort(cohort) || !validScheduleClass(klass)) return;
  const previous = previousMonth(cohort);
  const rawPreviousDays = await getSetting(scheduleKey(previous, klass));
  const previousDays = schoolDaysFor(rawPreviousDays, previous, klass);
  const days = shiftSchoolDays(previousDays, previous, cohort);
  await setSetting(scheduleKey(cohort, klass), JSON.stringify(days));
  revalidatePath("/admin/schedule");
  revalidatePath("/class");
  redirect(`/admin/schedule?cohort=${cohort}&klass=${klass}`);
}

export async function uploadLecture(_: FormState, fd: FormData): Promise<FormState> {
  if (!(await isAdmin())) return { error: "관리자 로그인이 필요해요." };
  const cohort = clean(fd.get("cohort"));
  // 반·RC/LC·시간대는 여러 개 고를 수 있어요. 고른 조합마다 강의를 하나씩 등록해요.
  const courses = [...new Set(fd.getAll("course").map(clean))].filter((c): c is CourseId => LECTURE_COURSES.includes(c as CourseId));
  const parts = [...new Set(fd.getAll("part").map(clean))].filter((p): p is Part => Object.hasOwn(PARTS, p));
  const slots = [...new Set(fd.getAll("slot").map(clean))].filter(isTimeSlot);
  const title = clean(fd.get("title"));
  const yt = youtubeId(clean(fd.get("url")));
  if (!/^\d{4}-\d{2}$/.test(cohort)) return { error: "기수를 선택해 주세요." };
  if (courses.length === 0) return { error: "반을 선택해 주세요." };
  if (parts.length === 0) return { error: "RC/LC를 선택해 주세요." };
  if (slots.length === 0) return { error: "오전반/저녁반을 선택해 주세요." };
  if (!title) return { error: "강의 제목을 입력해 주세요." };
  if (!yt) return { error: "유튜브 링크를 확인해 주세요." };
  // 수업 날짜(DAY)는 일정표로 자동: 올린 날이 수업일이면 그날, 아니면 가장 최근 수업일
  const today = todayKST();
  const dayOf = new Map(await Promise.all(courses.map(async (c) => [c, autoClassDay(await safe("upload.days", () => scheduleDays(cohort, `${c}-all` as ScheduleClass), [] as string[]), today)] as const)));
  let count = 0;
  for (const course of courses) for (const part of parts) for (const slot of slots) {
    await addLecture({ cohort, course, part, slot, title, youtube_id: yt, class_day: dayOf.get(course) ?? today });
    count++;
  }
  revalidatePath("/class");
  revalidatePath("/admin/lectures");
  return { ok: count > 1 ? `'${title}' 강의를 ${count}곳에 올렸어요.` : `'${title}' 강의를 올렸어요.` };
}

// [강의 관리] '오늘 수업 링크' 판: 시간표 칸마다 링크만 붙이면 반·RC/LC·오전/저녁이 자동 (LC 공통은 두 반에). 채운 칸만 한 번에 올려요.
export async function uploadBoardLectures(_: FormState, fd: FormData): Promise<FormState> {
  if (!(await isAdmin())) return { error: "관리자 로그인이 필요해요." };
  const cohort = clean(fd.get("cohort"));
  const date = clean(fd.get("date"));
  if (!/^\d{4}-\d{2}$/.test(cohort)) return { error: "기수를 확인해 주세요." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "수업 날짜를 골라 주세요." };
  const filled = boardRows(cohort).map((row) => ({ row, url: clean(fd.get(`link_${row.id}`)), title: clean(fd.get(`title_${row.id}`)) })).filter((x) => x.url);
  if (filled.length === 0) return { error: "링크를 하나 이상 붙여 넣어 주세요." };
  const bad = filled.filter((x) => !youtubeId(x.url));
  if (bad.length > 0) return { error: `유튜브 링크를 확인해 주세요: ${bad.map((x) => `${TIME_SLOTS[x.row.slot]} ${x.row.label}`).join(", ")}` };
  const [startDays, solveDays] = await Promise.all([
    safe("board.startDays", () => scheduleDays(cohort, "start-all"), [] as string[]),
    safe("board.solveDays", () => scheduleDays(cohort, "solve-all"), [] as string[]),
  ]);
  const nowRow = await safe("board.nowRow", async () => {
    const { currentWindow, kstHHMM } = await import("@/lib/liveAuto");
    const { lectureDay } = await import("@/lib/access");
    const todays = (await (await import("@/lib/db")).listLectures(cohort)).filter((l) => lectureDay(l) === date);
    const w = currentWindow(boardRows(cohort), kstHHMM(new Date().toISOString()), todays);
    return w ? { id: w.row.id, registered: w.registered } : null;
  }, null);
  let count = 0;
  for (const { row, url, title } of filled) {
    const no = sessionNo(row.courses.includes("start") ? startDays : solveDays, date);
    const t = title || defaultTitle(row, date, no);
    // 지금 수업 중인 칸에 오늘 링크를 처음 붙이면 그 수업 불라방 학생에게 알림 (자동 연결이 이미 올린 칸 · 지난 날짜 · 다른 시간 칸은 알리지 않아요)
    if (date === todayKST() && nowRow?.id === row.id && !nowRow.registered) await safe("push.liveManual", async () => (await import("@/lib/pushLive")).notifyLive({ cohort, day: date, title: t, targets: targetsOf(row), admins: false }), undefined, 9000);
    for (const target of targetsOf(row)) {
      await addLecture({ cohort, ...target, title: t, youtube_id: youtubeId(url)!, class_day: date });
      count++;
    }
  }
  revalidatePath("/class");
  revalidatePath("/admin/lectures");
  return { ok: `${dateLabel(date)} 수업 ${filled.length}칸을 올렸어요 (학생 반 ${count}곳에 연결).` };
}

// 유튜브 방송 자동 연결: [지금 확인] · [연결 끊기] (관리자만)
export async function checkYoutubeNow() {
  if (!(await isAdmin())) return;
  const { syncLive } = await import("@/lib/youtubeLive");
  await safe("youtube.checkNow", () => syncLive(true), [] as string[], 9000);
  revalidatePath("/class");
  revalidatePath("/admin/lectures");
}
export async function unlinkYoutube() {
  if (!(await isAdmin())) return;
  const { disconnectYoutube } = await import("@/lib/youtubeLive");
  await disconnectYoutube();
  revalidatePath("/admin/lectures");
}

// 올린 강의의 제목·링크·기수·반·RC/LC 고치기 (잘못된 값이면 그대로 둬요)
export async function editLecture(fd: FormData) {
  if (!(await isAdmin())) return;
  const cohort = clean(fd.get("cohort"));
  const course = clean(fd.get("course")) as CourseId;
  const part = clean(fd.get("part")) as Part;
  const slot = clean(fd.get("slot"));
  const title = clean(fd.get("title"));
  const yt = youtubeId(clean(fd.get("url")));
  if (!validCohort(cohort) || !LECTURE_COURSES.includes(course) || !Object.hasOwn(PARTS, part) || !isTimeSlot(slot) || !title || !yt) return;
  const day = clean(fd.get("class_day"));
  await updateLecture(clean(fd.get("id")), { cohort, course, part, slot, title, youtube_id: yt, ...(/^\d{4}-\d{2}-\d{2}$/.test(day) ? { class_day: day } : {}) });
  revalidatePath("/admin/lectures");
  revalidatePath("/class");
}

export async function removeLecture(fd: FormData) {
  if (!(await isAdmin())) return;
  await deleteLecture(clean(fd.get("id")));
  revalidatePath("/admin/lectures");
}

// ── LC 음원 (관리자): 제목 + 구글 드라이브 공유 링크 ─────────
// 파일은 드라이브에 두고 링크만 저장해요. (Supabase 보관함 전송량을 쓰지 않아요)
export async function addAudioLink(_: FormState, fd: FormData): Promise<FormState> {
  if (!(await isAdmin())) return { error: "관리자 로그인이 필요해요." };
  const cohort = clean(fd.get("cohort"));
  const book = clean(fd.get("book"));
  if (!validCohort(cohort) || !isAudioBook(book)) return { error: "기수와 LC 교재를 다시 골라 주세요." };
  const title = cleanMaterialTitle(clean(fd.get("title")));
  const link = cleanMaterialLink(clean(fd.get("link")));
  if (!title) return { error: "제목을 입력해 주세요. (예: PART 1)" };
  if (!link) return { error: "링크는 https://로 시작하는 공유 링크를 붙여 넣어 주세요." };
  const same = (await listAudios(cohort)).filter((a) => a.book === book);
  await createAudioLink({ cohort, book, title, link_url: link, sort_order: same.reduce((max, a) => Math.max(max, a.sort_order), 0) + 1 });
  await autoCleanupAudios(); // 기간이 끝나고 7일 지난 기수 음원은 새로 등록할 때 자동으로 지워요
  revalidatePath("/admin/audio");
  revalidatePath("/class");
  return { ok: `'${title}' 음원 링크를 등록했어요.` };
}

// 자료실 자료 등록·삭제 (SQL 109): 제목 + 구글 드라이브 링크, 수강 월 · 대상 반
export async function addClassFileLink(_: FormState, fd: FormData): Promise<FormState> {
  if (!(await isAdmin())) return { error: "관리자 로그인이 필요해요." };
  const cohort = clean(fd.get("cohort"));
  if (!validCohort(cohort)) return { error: "수강 월을 다시 골라 주세요." };
  const title = cleanMaterialTitle(clean(fd.get("title")));
  const link = cleanMaterialLink(clean(fd.get("link")));
  if (!title) return { error: "제목을 입력해 주세요." };
  if (!link) return { error: "링크는 https://로 시작하는 공유 링크를 붙여 넣어 주세요." };
  const same = await listClassFiles([cohort]);
  await addClassFile({ cohort, course: fileTarget(clean(fd.get("course"))), title, link_url: link, sort_order: same.reduce((m, f) => Math.max(m, f.sort_order), 0) + 1 });
  revalidatePath("/admin/audio");
  revalidatePath("/class/files");
  return { ok: `'${title}' 자료를 등록했어요.` };
}
export async function removeClassFile(fd: FormData) {
  if (!(await isAdmin())) return;
  await deleteClassFile(clean(fd.get("id")));
  revalidatePath("/admin/audio");
  revalidatePath("/class/files");
}

export async function moveAudio(fd: FormData) {
  if (!(await isAdmin())) return;
  const audio = await getAudio(clean(fd.get("id")));
  if (!audio) return;
  const list = (await listAudios(audio.cohort)).filter((a) => a.book === audio.book);
  const i = list.findIndex((a) => a.id === audio.id);
  const j = clean(fd.get("dir")) === "up" ? i - 1 : i + 1;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  // 순서가 꼬이지 않게 이 교재 목록 전체를 1, 2, 3… 으로 다시 매겨요.
  await Promise.all(list.map((a, n) => (a.sort_order === n + 1 ? null : setAudioOrder(a.id, n + 1))));
  revalidatePath("/admin/audio");
  revalidatePath("/class");
}

export async function removeAudio(fd: FormData) {
  if (!(await isAdmin())) return;
  const audio = await getAudio(clean(fd.get("id")));
  if (audio) await deleteAudios([audio]);
  revalidatePath("/admin/audio");
  revalidatePath("/class");
}

// 관리자: 학생 한 명의 LC 음원 기간을 오늘부터 7일 다시 열어요.
export async function extendAudio(fd: FormData) {
  if (!(await isAdmin())) return;
  const id = clean(fd.get("id"));
  const d = new Date(Date.parse(`${todayKST()}T00:00:00Z`) + 6 * 86400000).toISOString().slice(0, 10);
  await updateApplication(id, { audio_extended_until: d });
  revalidatePath(`/admin/students/${id}`);
  revalidatePath("/class");
}

// 관리자: 강의 연장권 주기 · 날짜 바꾸기 · 빼기 (한 명 또는 체크한 여러 명, 2026-12-31 Vella). 납부 완료 학생만 줄 수 있어요.
async function setExtend(fd: FormData, off: boolean) {
  if (!(await isAdmin())) return;
  const apps = await getApplications(checkedIds(fd));
  const day = clean(fd.get("extend_until"));
  const untils = new Map<string, string>();
  for (const c of new Set(apps.map((a) => a.cohort))) untils.set(c, await cohortLectureUntil(c));
  const done: string[] = [], skipped: string[] = [];
  for (const a of apps) {
    if (off) {
      if (!a.view_extended_until) continue;
      await updateApplication(a.id, extendOff(a));
      done.push(a.name);
      continue;
    }
    const patch = a.status === "paid" || a.status === "shipped" ? extendPatch(a, untils.get(a.cohort)!, day) : null;
    if (!patch) { skipped.push(`${a.name}(${a.status === "paid" || a.status === "shipped" ? `종강일 ${dayLabelKo(untils.get(a.cohort)!)}보다 뒤 날짜로 골라 주세요` : "납부 완료가 아니에요"})`); continue; }
    await updateApplication(a.id, patch);
    done.push(a.name);
  }
  revalidatePath("/admin");
  revalidatePath("/class");
  const back = clean(fd.get("back"));
  const url = new URL(back.startsWith("/admin") ? back : "/admin", "http://x");
  const what = off ? "연장권을 뺐어요" : done.length ? `연장권을 줬어요 · ${dayLabelKo(day)}까지` : "";
  url.searchParams.set("ext", apps.length === 0 ? "학생을 먼저 체크해 주세요" : [done.length ? `${done.length}명 ${what}` : "", skipped.length ? `못 준 학생: ${skipped.join(", ")}` : "", !done.length && !skipped.length ? "연장권이 있는 학생이 없어요" : ""].filter(Boolean).join(" / "));
  redirect(`${url.pathname}?${url.searchParams}`);
}
export async function giveExtend(fd: FormData) { await setExtend(fd, false); }
export async function removeExtend(fd: FormData) { await setExtend(fd, true); }

// 그 기수 모든 반의 다운로드 기간이 끝난 음원을 보관함에서 지워요.
export async function cleanupExpiredAudios() {
  if (!(await isAdmin())) return;
  const today = todayKST();
  const all = await listAudios();
  const kept = keepForNext(all);
  for (const cohort of [...new Set(all.map((a) => a.cohort))]) {
    const end = await audioExpiresOn(cohort);
    if (end && end < today) await deleteAudios(all.filter((a) => a.cohort === cohort && !kept.has(a.id)));
  }
  revalidatePath("/admin/audio");
}

// [특강 관리] 보관함 정리: 지운 특강의 자료 파일을 Supabase 보관함에서도 지워요.
export async function cleanupSpecialFiles() {
  if (!(await isAdmin())) return;
  const n = await cleanupOrphanSpecialFiles();
  redirect(`/admin/special?cleaned=${n}`);
}

// ── YBM 인강생 교재 주문 (개념 zip, 택배만) ─────────
export async function createYbmOrderAction(_: FormState, fd: FormData): Promise<FormState> {
  const name = normName(clean(fd.get("name")));
  const phone = clean(fd.get("phone")).replace(/[^0-9]/g, "");
  const address = clean(fd.get("address"));
  const addressDetail = clean(fd.get("address_detail")).slice(0, 100);
  const depositor = normName(clean(fd.get("depositor"))) || name;
  const proof = fd.get("proof");
  if (!/^[가-힣a-zA-Z ]{2,20}$/.test(name)) return { error: "이름을 한글 또는 영문으로 정확히 입력해 주세요." };
  if (!/^01[0-9]{8,9}$/.test(phone)) return { error: "연락처를 정확히 입력해 주세요. (예: 010-1234-5678)" };
  if (address.length < 10) return { error: "택배 받을 주소를 정확히 입력해 주세요." };
  if (!(proof instanceof File) || proof.size === 0) return { error: "인강 수강증 캡처 사진을 올려 주세요." };
  if (!fd.get("agree")) return { error: "개인정보 수집·이용에 동의해 주세요." };
  if (!["image/jpeg", "image/png", "image/webp"].includes(proof.type)) return { error: "수강증은 사진(JPG·PNG) 파일로 올려 주세요." };
  if (proof.size > 4 * 1024 * 1024) return { error: "사진이 너무 커요. 다시 골라 주세요." };
  // 같은 이름·연락처로 아직 발송 전 주문이 있으면 새로 만들지 않고 그 주문으로 보내요.
  await safe("expireUnpaid", () => expireUnpaid(Date.now()), null);
  const existing = (await listYbmOrders()).find((o) => o.status !== "shipped" && o.status !== "cancelled" && o.name === name && o.phone === phone);
  if (existing) redirect(`/ybm/${existing.id}?again=1`);
  const id = await createYbmOrder({ name, phone, address, address_detail: addressDetail || null, depositor, amount: YBM_ORDER_AMOUNT }, { data: Buffer.from(await proof.arrayBuffer()), type: proof.type });
  await linkWaitingDeposit({ kind: "ybm", id, depositor, amount: YBM_ORDER_AMOUNT }); // 주문보다 먼저 온 입금 연결
  revalidatePath("/admin/delivery");
  redirect(`/ybm/${id}`);
}

// 관리자: 인강 주문 입금 확인 (입금 문자 자동 확인이 안 됐을 때)
export async function confirmYbmPayments(fd: FormData) {
  if (!(await isAdmin())) return;
  const ids = fd.getAll("ids").map(clean).filter((v) => v.startsWith("ybm:")).map((v) => v.slice(4));
  const pending = (await listYbmOrders()).filter((o) => ids.includes(o.id) && o.status === "pending").map((o) => o.id);
  await updateYbmOrders(pending, { status: "paid", paid_at: new Date().toISOString() });
  revalidatePath("/admin/delivery");
}

// ── 공지 ───────────────────────────────────────
// 학생: [확인했어요] → 이번 기수 본인 신청 모두에 확인 기록 (다시 안 떠요)
export async function readNotice(fd: FormData) {
  if (await isViewOnly()) return; // 강사 학생 화면 미리보기: 기록을 바꾸지 않아요
  const { apps } = await noticeIdentity();
  await markNoticeRead(clean(fd.get("id")), apps.map((a) => ({ id: a.id, cohort: a.cohort })));
  revalidatePath("/", "layout");
}

const COURSE_IDS = ["start", "solve", "intensive"] as const;
const TRACK_GROUPS = ["all", "alt", "rc", "lc"] as const;

// 관리자: 공지 저장 (새로 만들기 / 고치기). 섹션·대상은 편집 화면이 JSON으로 보내요.
export async function saveNoticeAction(fd: FormData) {
  if (!(await isAdmin())) return;
  const parse = <T,>(k: string): T[] => { try { const v = JSON.parse(String(fd.get(k) ?? "[]")); return Array.isArray(v) ? v : []; } catch { return []; } };
  const text = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);
  const sections: NoticeSection[] = parse<NoticeSection>("sections_json")
    .map((x) => ({ icon: text(x.icon, 20) || "pin", title: text(x.title, 60), body: text(x.body, 1000), gray: !!x.gray })) // 아이콘은 이름(components/Icon)으로 저장
    .filter((x) => x.title || x.body)
    .slice(0, 12);
  const pick = <T extends string>(arr: unknown, allowed: readonly T[]) => (Array.isArray(arr) ? arr.filter((v): v is T => allowed.includes(v as T)) : []);
  const targets: NoticeTarget[] = parse<NoticeTarget>("targets_json").map((r) => ({
    courses: pick(r.courses, COURSE_IDS),
    tracks: pick(r.tracks, TRACK_GROUPS),
    kinds: pick(r.kinds, ["onsite", "online"] as const),
    slots: pick(r.slots, ["am", "af", "pm"] as const),
  })).slice(0, 10);
  const title = clean(fd.get("title"));
  const starts_on = clean(fd.get("starts_on"));
  // 매달 반복 공지는 게시 종료일 대신 '개강일부터 n일'
  const repeat_monthly = !!fd.get("repeat_monthly");
  const repeat_days = repeat_monthly ? Math.min(31, Math.max(1, Number(clean(fd.get("repeat_days"))) || 7)) : null;
  const ends_on = repeat_monthly ? "2099-12-31" : clean(fd.get("ends_on"));
  if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(starts_on) || !/^\d{4}-\d{2}-\d{2}$/.test(ends_on) || ends_on < starts_on) return;
  const useStudy = !!fd.get("link_study");
  const linkUrl = clean(fd.get("link_url"));
  const fields = {
    title,
    to_label: clean(fd.get("to_label")),
    lead: String(fd.get("lead") ?? "").trim().slice(0, 600),
    sections,
    link_label: clean(fd.get("link_label")) || null,
    link_url: useStudy ? "@study" : /^https:\/\//.test(linkUrl) ? linkUrl : null,
    targets,
    starts_on,
    ends_on,
    popup: !!fd.get("popup"),
    pinned: !!fd.get("pinned"),
    repeat_monthly,
    repeat_days,
    repeat_after_week1: repeat_monthly && !!fd.get("repeat_after_week1"),
    // 대상 수강 월: 그 달 수강생에게만 (비우면 모든 달). 매달 반복 공지는 모든 달.
    cohort: !repeat_monthly && /^\d{4}-(0[1-9]|1[0-2])$/.test(clean(fd.get("cohort"))) ? clean(fd.get("cohort")) : null,
  };
  const id = clean(fd.get("id"));
  if (id) await updateNotice(id, fields);
  else await createNotice(fields);
  revalidatePath("/", "layout");
}

export async function deleteNoticeAction(fd: FormData) {
  if (!(await isAdmin())) return;
  await deleteNotice(clean(fd.get("id")));
  revalidatePath("/", "layout");
}

// ── 문풀반 데일리 테스트 ───────────────────────
// 학생: 결과 입력. 그날 23:59까지는 제출·수정, 같은 달 지난 테스트는 '밀린 테스트'로 한 번 제출. (늦게 낸 것은 저장만 하고 화면에 표시하지 않아요)
export async function submitTestResult(_: FormState, fd: FormData): Promise<FormState> {
  if (await isViewOnly()) return { error: VIEW_ONLY };
  const appId = clean(fd.get("app_id"));
  const day = clean(fd.get("day"));
  const kind = clean(fd.get("kind")) as TestKind;
  const testNo = Number(clean(fd.get("test_no")));
  const score = Number(clean(fd.get("score")));
  const wrong = clean(fd.get("wrong")).split(",").filter(Boolean).map(Number).sort((a, b) => a - b);
  const today = todayKST();
  const { apps } = await activeStudentApps();
  const app = apps.find((a) => a.id === appId);
  if (!app || !takesTests(app)) return { error: "테스트를 볼 수 있는 수강 신청이 아니에요." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return { error: "아직 제출할 수 없는 테스트예요." };
  const { plan } = await planFor(app.cohort);
  const classDays = await classDaysOf(app);
  // 그 기수 기간(그 달 안, 앞달 말 개강이면 첫 수업일부터)에만 내요
  if (!testMonthOpen(app.cohort, classDays, today)) return { error: "지난달 테스트는 제출할 수 없어요." };
  // 앞으로의 테스트는 다음 수업일 것만 미리 낼 수 있어요
  if (day > today && day !== earlyTestDay(classDays, today, app.cohort)) return { error: "아직 제출할 수 없는 테스트예요. 다음 수업일 테스트만 미리 낼 수 있어요." };
  // 같은 날 같은 종류를 2개 보는 날도 있어서 번호까지 맞춰 찾아요 (번호가 없으면 그날 첫 번째)
  // 미리 내기는 오늘 테스트를 다 낸 뒤에만 (2026-12-17 Vella)
  if (day > today) {
    const todays = testsForClassDay(plan, classDays, today);
    if (todays.length > 0) {
      const mine = (await listTestResults({ appIds: [app.id] })).filter((r) => r.day === today);
      if (todays.some((t) => !mine.some((r) => r.kind === t.kind && r.test_no === t.no))) return { error: "오늘 테스트를 먼저 내 주세요. 다 내면 다음 수업 테스트가 열려요." };
    }
  }
  const specs = testsForClassDay(plan, classDays, day).filter((t) => t.kind === kind);
  const spec = specs.find((t) => t.no === testNo) ?? (testNo ? undefined : specs[0]);
  if (!spec) return { error: "이 날짜에는 이 테스트가 없어요." };
  if (clean(fd.get("score")) === "") return { error: "맞은 개수를 적어 주세요." };
  const problem = checkTestAnswer(spec.questions, score, kind === "rc" ? wrong : []);
  if (problem) return { error: problem };
  const late = day < today;
  if (late && (await listTestResults({ appIds: [app.id] })).some((r) => r.day === day && r.kind === kind && r.test_no === spec.no)) {
    return { error: "지난 테스트는 한 번만 제출할 수 있어요." };
  }
  await saveTestResult({ app_id: app.id, cohort: app.cohort, day, kind, test_no: spec.no, questions: spec.questions, score, wrong: kind === "rc" ? wrong : [], late });
  revalidatePath("/class");
  revalidatePath("/class/tests");
  revalidatePath("/admin/tests");
  const [, m, dd] = day.split("-").map(Number);
  return { ok: late ? "저장했어요!" : day > today ? `미리 저장했어요! ${m}/${dd} 23:59까지 고칠 수 있어요.` : "저장했어요! 오늘 23:59까지 고칠 수 있어요." };
}

// 관리자: 두 개 보는 날 켜기/끄기 (그날 그 종류 2개, 이후 번호가 밀려요)
export async function setTestDoubleAction(fd: FormData) {
  if (!(await isAdmin())) return;
  const day = clean(fd.get("day"));
  const kind = clean(fd.get("kind"));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || (kind !== "word" && kind !== "rc")) return;
  await setTestDouble({ day, kind }, clean(fd.get("on")) === "1");
  revalidatePath("/admin/tests");
  revalidatePath("/class");
  revalidatePath("/class/tests");
}

// 관리자: 특정 날짜 테스트 번호·문항 수 직접 고치기 / 자동 계산으로 되돌리기
export async function saveTestOverrideAction(fd: FormData) {
  if (!(await isAdmin())) return;
  const day = clean(fd.get("day"));
  const kind = clean(fd.get("kind"));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || (kind !== "word" && kind !== "rc")) return;
  if (clean(fd.get("reset"))) {
    await deleteTestOverride(day, kind);
  } else {
    const none = clean(fd.get("none")) === "1";
    const no = Number(clean(fd.get("test_no")));
    const q = Number(clean(fd.get("questions")));
    if (!none && (!Number.isInteger(no) || no < 1 || no > 99 || !Number.isInteger(q) || q < 1 || q > 100)) return;
    await saveTestOverride({ day, kind, test_no: none ? null : no, questions: none ? null : q });
  }
  revalidatePath("/admin/tests");
  revalidatePath("/class");
}

// ── 자주 묻는 질문 · 질문함 ─────────────────────
// 학생 질문함은 없앴어요: 새 질문은 받지 않아요.
// 예전 화면이 열려 있어도 저장되지 않게 막아요. 지난 질문은 관리자 [FAQ] 맨 아래 '지난 질문함'에 남아 있어요.
export async function submitQuestion(_: FormState, _fd: FormData): Promise<FormState> {
  return { error: "질문 남기기는 더 이상 받지 않아요." };
}

function faqFields(fd: FormData) {
  const category = clean(fd.get("category")) || clean(fd.get("new_category"));
  const question = clean(fd.get("question"));
  const answer = String(fd.get("answer") ?? "").trim().slice(0, 3000);
  const audience: "public" | "student" = clean(fd.get("audience")) === "student" ? "student" : "public";
  return category && question ? { category, question, answer, audience } : null;
}

export async function addFaq(fd: FormData) {
  if (!(await isAdmin())) return;
  const fields = faqFields(fd);
  if (!fields) return;
  const last = (await listFaq()).reduce((m, f) => Math.max(m, f.sort_order), 0);
  await createFaq({ ...fields, published: !!fd.get("published"), sort_order: last + 10 });
  revalidatePath("/admin/faq");
  revalidatePath("/faq");
  revalidatePath("/");
  revalidatePath("/class/faq");
}

export async function saveFaq(fd: FormData) {
  if (!(await isAdmin())) return;
  const fields = faqFields(fd);
  if (!fields) return;
  await updateFaq(clean(fd.get("id")), { ...fields, published: !!fd.get("published") });
  revalidatePath("/admin/faq");
  revalidatePath("/faq");
  revalidatePath("/");
  revalidatePath("/class/faq");
}

// 카테고리 이름 바꾸기: 그 카테고리의 모든 질문을 한 번에 새 이름으로 옮겨요.
export async function renameFaqCategory(fd: FormData) {
  if (!(await isAdmin())) return;
  const from = clean(fd.get("from"));
  const to = clean(fd.get("to"));
  if (!from || !to || from === to) return;
  for (const f of (await listFaq()).filter((x) => x.category === from)) await updateFaq(f.id, { category: to });
  revalidatePath("/admin/faq");
  revalidatePath("/faq");
  revalidatePath("/");
  revalidatePath("/class/faq");
}

export async function toggleFaq(fd: FormData) {
  if (!(await isAdmin())) return;
  const item = await getFaq(clean(fd.get("id")));
  if (item) await updateFaq(item.id, { published: !item.published });
  revalidatePath("/admin/faq");
  revalidatePath("/faq");
  revalidatePath("/");
  revalidatePath("/class/faq");
}

// 같은 카테고리 안에서 한 칸 위/아래로 옮겨요.
export async function moveFaq(fd: FormData) {
  if (!(await isAdmin())) return;
  const item = await getFaq(clean(fd.get("id")));
  if (!item) return;
  const all = await listFaq();
  const list = all.filter((f) => f.category === item.category);
  const i = list.findIndex((f) => f.id === item.id);
  const j = clean(fd.get("dir")) === "up" ? i - 1 : i + 1;
  if (j < 0 || j >= list.length) return;
  await Promise.all([updateFaq(list[i].id, { sort_order: list[j].sort_order }), updateFaq(list[j].id, { sort_order: list[i].sort_order })]);
  revalidatePath("/admin/faq");
  revalidatePath("/faq");
  revalidatePath("/");
  revalidatePath("/class/faq");
}

export async function removeFaq(fd: FormData) {
  if (!(await isAdmin())) return;
  await deleteFaq(clean(fd.get("id")));
  revalidatePath("/admin/faq");
  revalidatePath("/faq");
  revalidatePath("/");
  revalidatePath("/class/faq");
}

export async function toggleQuestionChecked(fd: FormData) {
  if (!(await isAdmin())) return;
  const q = await getQuestion(clean(fd.get("id")));
  if (q) await updateQuestion(q.id, { checked: !q.checked });
  revalidatePath("/admin/faq");
}

// 질문함의 질문을 숨김 상태 FAQ로 올려요. 답을 채운 뒤 공개하면 돼요.
export async function promoteQuestion(fd: FormData) {
  if (!(await isAdmin())) return;
  const q = await getQuestion(clean(fd.get("id")));
  if (!q) return;
  const last = (await listFaq()).reduce((m, f) => Math.max(m, f.sort_order), 0);
  await createFaq({ category: "기타", question: q.content.slice(0, 200), answer: "", published: false, sort_order: last + 10 });
  await updateQuestion(q.id, { checked: true });
  revalidatePath("/admin/faq");
}

// ── 첫 수업 미션 ───────────────────────────────
const EMPTY_MISSION = { prev_score: null, target_score: null, exam_month: null, affiliation: null, instagram: null, message: null, intro_at: null, cafe_at: null, blog_at: null, insta_at: null, chat_cohort: null as string | null, intro_cohort: null as string | null, heard_from: null as string | null };
// 기존 기록(지난달 기록 포함)을 이어받아 이번 신청에 저장할 바탕을 만들어요.
function missionBase(mission: Mission | null) {
  if (!mission) return { ...EMPTY_MISSION };
  const { app_id: _app, updated_at: _updated, ...rest } = mission;
  return rest;
}

export async function saveMissionIntro(_: FormState, fd: FormData): Promise<FormState> {
  if (await isViewOnly()) return { error: VIEW_ONLY };
  const current = await studentMission();
  if (!current) return { error: "강의실에 로그인해 주세요." };
  if (!current.open) return { error: "첫 수업 미션은 개강일에 열려요." };
  const short = (k: string) => clean(fd.get(k)).slice(0, 40);
  const prev_score = short("prev_score");
  const target_score = short("target_score");
  const exam_month = short("exam_month");
  // 휴대폰 번호(필수): 동명이인 구분용. 학생 정보(student_profiles.phone)에 저장해요.
  // 2026-12-31부터 신청서에서 받아서, 번호가 없는 학생(그 전에 신청한 현장)에게만 칸이 나와요.
  const phone = cleanPhone(clean(fd.get("phone")));
  const profile = await safe("mission.profile", () => myProfileState(), null);
  if (!phone && !profile?.profile?.phone && !current.app.phone) return { error: "휴대폰 번호를 확인해 주세요. (예: 010-1234-5678)" };
  if (!prev_score || !target_score || !exam_month) return { error: "이전 점수, 목표 점수, 시험 예정은 꼭 적어 주세요." };
  // 벨라토익을 어떻게 알고 왔는지 (필수 · 여러 개 · 기타는 한 줄)
  const picked = fd.getAll("heard").map((v) => clean(v));
  const heard: string[] = HEARD_FROM.filter((h) => picked.includes(h));
  if (picked.includes(HEARD_ETC)) heard.push(`${HEARD_ETC}: ${short("heard_etc") || "-"}`);
  if (heard.length === 0) return { error: "벨라토익을 어떻게 알고 왔는지 하나 이상 골라 주세요." };
  const profileNo = profile?.no;
  if (profileNo && phone) await safe("mission.phone", () => saveStudentProfile(profileNo, { phone }), undefined);
  const base = missionBase(current.mission);
  await saveMission({
    ...base,
    app_id: current.app.id,
    prev_score,
    target_score,
    exam_month,
    affiliation: short("affiliation") || null,
    instagram: short("instagram") || null,
    message: clean(fd.get("message")) || null,
    intro_at: base.intro_at ?? new Date().toISOString(),
    intro_cohort: current.app.cohort,
    heard_from: heard.join(", "),
  });
  revalidatePath("/mission");
  revalidatePath("/class");
  return { ok: "저장했어요!" };
}

export async function markMission(fd: FormData) {
  if (await isViewOnly()) return;
  const step = clean(fd.get("step")) as MissionStep | "chat";
  if (step === "chat") {
    // 단톡방 들어가기 (1월 수업부터): 그 달 방에 들어갔다고 적어요
    const cur = await studentMission();
    if (!cur || !cur.open || !missionHasChat(cur.app.cohort)) return;
    await saveMission({ ...missionBase(cur.mission), app_id: cur.app.id, chat_cohort: cur.app.cohort });
    revalidatePath("/mission");
    revalidatePath("/class");
    return;
  }
  if (!MISSION_STEPS.includes(step) || step === "intro_at") return;
  const current = await studentMission();
  if (!current || !current.open) return;
  const base = missionBase(current.mission);
  await saveMission({ ...base, app_id: current.app.id, [step]: base[step] ?? new Date().toISOString() });
  revalidatePath("/mission");
  revalidatePath("/class");
}

// ── 특강 신청 ──────────────────────────────
// 수강생: 그 달 납부 완료 신청으로 (이름 + 강의실 비밀번호, 또는 로그인한 학생) · 현장/불라방
// 비수강생(2026-11-28 Vella): 학원 문자 → 카카오·구글 로그인 + 이름·휴대폰 → 현장만 (registerGuestSpecial)
// 12월 특강부터 보증금 없음(바로 확정), 현장 정원 90명 (lib/special.ts)
const validTime = (v: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const validDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
const FULL_MSG = `현장 자리가 다 찼어요(${SPECIAL_CAPACITY}명).`;
const onsiteFull = async (eventId: string) => onsiteTaken(await listSpecialRegistrations(eventId)) >= SPECIAL_CAPACITY;
const confirmedOnsiteMsg = (event: { event_date: string; starts_at: string; ends_at: string | null }) =>
  `신청이 확정됐어요. ${specialWhen(event)} · 시작 10분 전까지 필기구를 챙겨 ${CLASSROOM}로 와 주세요.`;

export async function registerSpecialLecture(_: FormState, fd: FormData): Promise<FormState> {
  if (await isViewOnly()) return { error: VIEW_ONLY };
  if (clean(fd.get("guest")) === "1") return registerGuestSpecial(fd);
  const eventId = clean(fd.get("event_id"));
  const mode = clean(fd.get("mode"));
  const name = clean(fd.get("name"));
  const pin = clean(fd.get("pin"));
  const event = await getSpecialLecture(eventId);
  if (!event || event.published === false) return { error: "신청할 특강을 선택해 주세요." };
  // 한 학생만 늦게 신청하게 연 경우(settings special_late)는 로그인한 그 학생에게만 마감이 늦어요
  const lateOk = specialRegistrationOpen(lateFor(event, await getSetting("special_late"), (await activeStudentApps()).apps.map((x) => x.id)));
  if (!specialRegistrationOpen(event) && !lateOk) return { error: "신청이 마감됐어요." };
  if (mode !== "onsite" && mode !== "online") return { error: "현장 또는 불라방을 선택해 주세요." };
  // 구글·카카오만 방식: 이름·비밀번호 칸 없이 로그인한 학생의 신청으로 확인해요
  const social = (await loginSetup()).mode === "social";
  if (!social && (!name || !/^\d{4}$/.test(pin))) return { error: "이름과 강의실 비밀번호 4자리를 입력해 주세요." };

  const mine: Application[] = social
    ? (await activeStudentApps()).apps
    : (await findByName(name)).filter((a) => checkPin(pin, a.pin_hash) && isActive(a));
  if (social && mine.length === 0) return { error: "먼저 구글 또는 카카오로 로그인해 주세요." };
  const month = mine.filter((a) => a.cohort === event.event_date.slice(0, 7));
  if (month.length === 0) {
    await sleep(800);
    return { error: social ? "이 달 수강 신청 내역이 없어요. 수강생이 아니면 '수강생이 아니에요'로 신청해 주세요." : "이름 또는 강의실 비밀번호가 맞지 않아요. 이 달 수강생이 아니면 '수강생이 아니에요'로 신청해 주세요." };
  }
  const paid = month.filter(canWatch);
  if (paid.length === 0) return { error: "수강 신청 후에 특강을 신청할 수 있어요." };

  // 특강 신청 후에는 강의실 로그인 상태가 돼서 이 페이지에서 바로 신청 내용을 볼 수 있어요.
  await setStudent(mine.map((a) => a.id));
  await expireSpecialDeposits(DEPOSIT_MINUTES);
  const existing = (await getSpecialRegistrationsFor(paid.map((a) => a.id))).filter((r) => r.special_lecture_id === eventId);
  // 입금 기한이 지나 취소된 신청은 지우고 새로 받아요.
  for (const r of existing.filter((x) => x.deposit === "cancelled")) await deleteSpecialRegistration(r.id);
  const already = existing.some((r) => r.deposit !== "cancelled");
  if (already) {
    revalidatePath("/special");
    return { ok: "이미 신청한 특강이에요. 아래에서 신청 내용을 확인해 주세요." };
  }
  // 후기가 필요한 특강(2회차): 네이버 후기 캡처가 확인된 수강생만 (현장·불라방 모두)
  if (event.review_required && !(await reviewPassesFor(paid.map((a) => a.id))).some((p) => p.special_lecture_id === eventId)) {
    return { error: "네이버 후기를 남기면 이 무료 특강을 들을 수 있어요. 위에서 후기 캡처를 올려 주세요." };
  }
  if (mode === "onsite" && (await onsiteFull(eventId))) return { error: `${FULL_MSG} 불라방으로 신청해 주세요.` };
  const deposit = needsDeposit(event);
  await createSpecialRegistration({ special_lecture_id: eventId, application_id: paid[0].id, mode, name: paid[0].name, deposit: mode === "onsite" && deposit ? "pending" : null });
  revalidatePath("/special");
  return {
    ok: mode === "online"
      ? "신청이 완료됐어요. 자료는 특강 하루 전, 참여 링크는 특강 시작 전에 이 페이지에 올라와요."
      : deposit
        ? "신청이 완료됐어요. 보증금 1만 원을 본인 이름으로 입금해 주세요. 특강에 참여하면 현장에서 100% 돌려드려요. 계좌는 아래 '내 특강 신청'에 있어요."
        : confirmedOnsiteMsg(event),
  };
}

// 비수강생 특강 신청: 카카오·구글 로그인(처음이면 이 신청으로 계정이 만들어져요) + 이름·휴대폰 + 개인정보 동의(필수) + '벨라토익 소식 받을게요'(선택)
// 개인번호를 받아요(모의고사 답안지 수험번호 칸). 예전에 수강한 학생이면 그 번호를 그대로 써요.
async function registerGuestSpecial(fd: FormData): Promise<FormState> {
  const eventId = clean(fd.get("event_id"));
  const name = clean(fd.get("guest_name")).replace(/\s/g, "");
  const phone = cleanPhone(clean(fd.get("guest_phone")));
  const optIn = clean(fd.get("news")) === "1";
  const event = await getSpecialLecture(eventId);
  if (!event || event.published === false) return { error: "신청할 특강을 선택해 주세요." };
  if (!specialRegistrationOpen(event)) return { error: "신청이 마감됐어요." };
  if (name.length < 2) return { error: "이름을 입력해 주세요." };
  if (!phone) return { error: "휴대폰 번호를 확인해 주세요. (예: 010-1234-5678)" };
  if (clean(fd.get("agree")) !== "1") return { error: "개인정보 수집·이용에 동의해 주세요." };

  // 계정: 로그인한 카카오·구글 학생 번호, 처음 로그인이면 지금 만들어요
  let account = await getAccountId();
  if (!account) {
    const pending = await getPendingLink();
    if (!pending || pending.none) return { error: "먼저 카카오 또는 구글로 로그인해 주세요." };
    const existingLink = await getLoginLink(pending.p, pending.sub);
    account = existingLink?.account_id ?? randomUUID();
    if (!existingLink) await saveLoginLink({ provider: pending.p, subject: pending.sub, account_id: account, email: pending.email, nickname: pending.nick, photo_url: pending.photo ?? null });
    await setAccount(account);
    await clearPendingLink();
  }
  // 이 달 수강생이면 수강생 신청으로 받아요 (같은 계정에 그 달 납부 완료 신청)
  const apps = (await appsByAccount(account)).filter(isActive);
  const monthPaid = apps.filter((a) => a.cohort === event.event_date.slice(0, 7) && canWatch(a));
  if (monthPaid.length > 0) {
    await setStudent(apps.map((a) => a.id));
    revalidatePath("/special");
    return { error: "이 달 수강생이에요. 새로고침한 뒤 '수강생이에요'로 신청해 주세요." };
  }

  let prospect = await getProspectByAccount(account);
  const now = new Date().toISOString();
  if (!prospect) {
    const no = numberForGroup(apps) ?? (await reserveStudentNo());
    prospect = await createProspect({ account_id: account, student_no: no, name, phone, news_opt_in: optIn });
  } else {
    const patch: Parameters<typeof updateProspect>[2] = { name, phone, news_opt_in: optIn, news_opt_in_at: optIn ? (prospect.news_opt_in ? prospect.news_opt_in_at : now) : null };
    if (!prospect.student_no) patch.student_no = numberForGroup(apps) ?? (await reserveStudentNo());
    await updateProspect(prospect.id, account, patch);
    prospect = { ...prospect, ...patch };
  }
  const mine = (await specialRegistrationsOfProspect(prospect.id)).filter((r) => r.special_lecture_id === eventId);
  for (const r of mine.filter((x) => x.deposit === "cancelled")) await deleteSpecialRegistration(r.id);
  if (mine.some((r) => r.deposit !== "cancelled")) {
    revalidatePath("/special");
    return { ok: `이미 신청한 특강이에요.${isMockSpecial(event) ? ` 개인번호 ${prospect.student_no}` : ""}` };
  }
  if (await onsiteFull(eventId)) return { error: `${FULL_MSG} 다음 특강에 만나요!` };
  const deposit = needsDeposit(event);
  await createSpecialRegistration({ special_lecture_id: eventId, application_id: null, prospect_id: prospect.id, mode: "onsite", name, phone, deposit: deposit ? "pending" : null });
  revalidatePath("/special");
  // 개인번호(답안지 수험번호 칸)는 모의고사를 보는 특강에서만 안내해요
  return { ok: `${deposit ? "신청이 완료됐어요. 보증금 1만 원을 30분 안에 본인 이름으로 입금해 주세요. 특강에 참여하면 현장에서 100% 돌려드려요. 계좌는 아래 '내 특강 신청'에 있어요." : confirmedOnsiteMsg(event)}${isMockSpecial(event) ? ` 개인번호 ${prospect.student_no}` : ""}` };
}

// 특강 페이지에서 강의실 계정으로 로그인 (강의실과 같은 이름·비밀번호)
export async function specialLogin(_: FormState, fd: FormData): Promise<FormState> {
  const name = clean(fd.get("name"));
  const pin = clean(fd.get("pin"));
  if (!name || !/^\d{4}$/.test(pin)) return { error: "이름과 강의실 비밀번호 4자리를 입력해 주세요." };
  after(() => safe("expireUnpaid", () => expireUnpaid(), null)); // 30분 지난 입금 대기 자동 취소는 응답 뒤에 (로그인은 기다리지 않아요)
  const result = loginApps(await findByName(name), (a) => checkPin(pin, a.pin_hash));
  if (result.cancelledId) redirect(`/my/${result.cancelledId}`); // 취소된 신청만 있으면 취소 안내 화면으로
  if (!result.apps) {
    await sleep(800);
    return { error: result.error };
  }
  if ((await loginSetup()).mode === "both" && !pinLoginAllowed(result.apps, await currentCohort())) {
    return { error: "이번 달 수강생은 카카오 또는 구글로 로그인해 주세요." };
  }
  await setStudent(result.apps.map((a) => a.id));
  redirect("/special");
}

export async function specialLogout() {
  await logoutAll();
  redirect("/special");
}

// ── 특강 관리 (관리자) ─────────────────────────
function specialFields(fd: FormData) {
  const event_date = clean(fd.get("event_date"));
  const title = clean(fd.get("title"));
  const starts_at = clean(fd.get("starts_at"));
  const ends_at = clean(fd.get("ends_at"));
  // 신청 마감 (한국 시간, 비우면 특강 전날 17:00)
  const deadline = clean(fd.get("registration_deadline"));
  if (!validDate(event_date) || !title || !validTime(starts_at)) return null;
  if (ends_at && (!validTime(ends_at) || ends_at <= starts_at)) return null;
  if (deadline && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(deadline)) return null;
  // 자료 안내 문구: 줄바꿈 그대로 저장 (앞뒤 빈 줄만 정리)
  const material_note = String(fd.get("material_note") ?? "").replace(/\r\n/g, "\n").trim().slice(0, 2000) || null;
  // 특강 규칙 (SQL 52): 현장 보증금 · 수강생 네이버 후기 · 신청 오픈 시각(한국 시간, 비우면 공개하면 바로)
  const opens = clean(fd.get("opens_at"));
  if (opens && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(opens)) return null;
  const rules = fd.has("rules") ? { deposit_required: !!fd.get("deposit_required"), review_required: !!fd.get("review_required"), opens_at: opens ? new Date(`${opens}:00+09:00`).toISOString() : null } : {};
  return { event_date, title, starts_at, ends_at: ends_at || null, registration_deadline: deadline ? new Date(`${deadline}:00+09:00`).toISOString() : null, material_note, ...rules };
}

export async function addSpecialLecture(fd: FormData) {
  if (!(await isAdmin())) return;
  const fields = specialFields(fd);
  if (!fields) return;
  await createSpecialLecture(fields);
  revalidatePath("/admin/special");
  revalidatePath("/special");
}

export async function saveSpecialLecture(fd: FormData) {
  if (!(await isAdmin())) return;
  const fields = specialFields(fd);
  const youtube = clean(fd.get("youtube_url"));
  const youtube_id = youtube ? youtubeId(youtube) : null;
  if (!fields || (youtube && !youtube_id)) return;
  await updateSpecialLecture(clean(fd.get("id")), { ...fields, youtube_id });
  revalidatePath("/admin/special");
  revalidatePath("/special");
}

// [특강 관리] 후기 필요 특강: 캡처가 자동으로 확인되지 않은 학생을 이름으로 찾아 신청을 열어 줘요 (그 달 납부 완료 신청, 동명이인이면 모두)
export async function grantReviewPass(fd: FormData) {
  if (!(await isAdmin())) return;
  const event = await getSpecialLecture(clean(fd.get("event_id")));
  const name = normName(clean(fd.get("name")));
  if (!event || !name) return;
  const apps = (await findByName(name)).filter((a) => a.cohort === event.event_date.slice(0, 7) && canWatch(a));
  for (const a of apps) await saveReviewPass({ special_lecture_id: event.id, application_id: a.id, image_hash: null, via: "admin" });
  revalidatePath("/admin/special");
  revalidatePath("/special");
}

export async function removeSpecialLecture(fd: FormData) {
  if (!(await isAdmin())) return;
  await deleteSpecialLecture(clean(fd.get("id")));
  revalidatePath("/admin/special");
  revalidatePath("/special");
}

// 현장 신청 명단 일괄 처리: 보증금 확정 / 입금 대기로 되돌리기 (환급은 현장에서 직접)
export async function bulkSpecialOnsite(fd: FormData) {
  if (!(await isAdmin())) return;
  const ids = fd.getAll("ids").map(clean).filter(Boolean);
  const op = clean(fd.get("op"));
  const patch =
    op === "confirm" ? { deposit: "paid" as const, deposit_paid_at: new Date().toISOString() }
    : op === "pending" ? { deposit: "pending" as const, deposit_paid_at: null }
    : null;
  if (!patch) return;
  await updateOnsiteRegistrations(ids, patch);
  revalidatePath("/admin/special");
  revalidatePath("/special");
}

// '확인 필요' 입금 문자를 특정 현장 신청에 연결해 확정하거나, 무시해요.
export async function resolveDepositEvent(fd: FormData) {
  if (!(await isAdmin())) return;
  const eventId = clean(fd.get("event_id"));
  const registrationId = clean(fd.get("registration_id"));
  if (registrationId) {
    await updateOnsiteRegistrations([registrationId], { deposit: "paid", deposit_paid_at: new Date().toISOString() });
    await updateDepositEvent(eventId, { result: "resolved", registration_id: registrationId });
  } else {
    await updateDepositEvent(eventId, { result: "dismissed" });
  }
  revalidatePath("/admin/special");
  revalidatePath("/special");
}

// '확인 필요' 교재비 입금 문자를 특정 수강 신청에 연결해 납부 확인하거나, 무시해요.
export async function resolveBookDepositEvent(fd: FormData) {
  if (!(await isAdmin())) return;
  const eventId = clean(fd.get("event_id"));
  const applicationId = clean(fd.get("application_id"));
  if (applicationId.startsWith("ybm:")) {
    const id = applicationId.slice(4);
    const order = (await listYbmOrders()).find((o) => o.id === id);
    if (!order) return;
    if (order.status === "pending") await updateYbmOrders([id], { status: "paid", paid_at: new Date().toISOString() });
    await updateDepositEvent(eventId, { result: "resolved", ybm_order_id: id });
    revalidatePath("/admin/delivery");
  } else if (applicationId) {
    const [app] = await getApplications([applicationId]);
    if (app?.status === "pending") await updateApplications([app.id], { status: "paid" });
    await updateDepositEvent(eventId, { result: "resolved", application_id: applicationId });
  } else {
    await updateDepositEvent(eventId, { result: "dismissed" });
  }
  revalidatePath("/admin");
}

// 학생이 데스크(config DESK)에서 교재를 받고 직접 '받았어요'를 눌러요. (본인 신청 · 불라방 데스크 수령 · 납부 완료만)
export async function confirmBookReceived(fd: FormData) {
  if (await isViewOnly()) return;
  const id = clean(fd.get("id"));
  const { apps } = await activeStudentApps();
  const app = apps.find((a) => a.id === id);
  if (!app || app.status !== "paid") return;
  // 데스크 수령 학생 · 강의실에서 받는 현장 학생(QR로 출석한 뒤에만)
  if (!isDeskPickup(app) && !(app.kind === "onsite" && (await listAttendance([app.id])).length > 0)) return;
  await updateApplication(app.id, { status: "shipped" });
  revalidatePath(`/my/${app.id}`);
  revalidatePath("/class");
  revalidatePath("/check");
  revalidatePath("/admin/roster");
  revalidatePath("/admin");
  if (app.kind === "onsite" && !isDeskPickup(app)) redirect("/check?got=1"); // 출석 QR 화면에서 눌렀어요
}

// 관리자: 출석했는데 [받았어요]를 안 누른 현장 학생을 한 번에 수령 완료로 (오늘 한눈에, 2026-12-30)
export async function bulkConfirmClassBooks(fd: FormData) {
  if (!(await isAdmin())) return;
  const apps = (await getApplications(checkedIds(fd))).filter((a) => a.kind === "onsite" && a.status === "paid");
  if (apps.length > 0) await updateApplications(apps.map((a) => a.id), { status: "shipped" });
  revalidatePath("/admin");
  revalidatePath("/admin/roster");
}

// 관리자용: 은행 문자 예시를 붙여 넣어 이름·금액이 제대로 읽히는지 확인 (저장하지 않아요)
export async function testBankSms(_: FormState, fd: FormData): Promise<FormState> {
  if (!(await isAdmin())) return { error: "관리자 로그인이 필요해요." };
  const parsed = parseBankSms(String(fd.get("sms") ?? "").slice(0, 2000));
  return parsed ? { ok: `입금자명: ${parsed.name} · 금액: ${parsed.amount.toLocaleString("ko-KR")}원` } : { error: "이 문자에서는 입금자명·금액을 읽지 못했어요. 문자 예시를 Claude에게 보내 주세요." };
}

export async function removeSpecialRegistration(fd: FormData) {
  if (!(await isAdmin())) return;
  await deleteSpecialRegistration(clean(fd.get("id")));
  revalidatePath("/admin/special");
  revalidatePath("/special");
}

// 특강 자료 (관리자): 제목 + 구글 드라이브 공유 링크
export async function addSpecialMaterialLink(_: FormState, fd: FormData): Promise<FormState> {
  if (!(await isAdmin())) return { error: "관리자 로그인이 필요해요." };
  const event = await getSpecialLecture(clean(fd.get("event_id")));
  if (!event) return { error: "특강을 찾을 수 없어요." };
  const title = cleanMaterialTitle(clean(fd.get("title")));
  const link = cleanMaterialLink(clean(fd.get("link")));
  if (!title) return { error: "자료 제목을 입력해 주세요." };
  if (!link) return { error: "링크는 https://로 시작하는 공유 링크를 붙여 넣어 주세요." };
  await createSpecialMaterialLink(event.id, title, link);
  revalidatePath("/admin/special");
  revalidatePath("/special");
  return { ok: `'${title}' 자료 링크를 등록했어요.` };
}

export async function removeSpecialMaterial(fd: FormData) {
  if (!(await isAdmin())) return;
  await deleteSpecialMaterial(clean(fd.get("id")));
  revalidatePath("/admin/special");
  revalidatePath("/special");
}

// 학생이 반을 잘못 고른 경우 Vella가 바로잡기 (교재·금액 자동 재계산)
export async function changeClass(fd: FormData) {
  if (!(await isAdmin())) return;
  const id = clean(fd.get("id"));
  const [course, track] = clean(fd.get("class")).split(":") as [CourseId, Track];
  if (!Object.hasOwn(COURSES, course) || !COURSES[course].tracks.includes(track)) return;
  const a = await getApplication(id);
  if (!a) return;
  const continuing = course === "start" && isAlt(track) && a.continuing;
  // 교재를 직접 고친 신청은 반만 바꾸고 교재·금액은 그대로 (⚠️ 교재 조정 표시로 확인)
  if (a.books_adjusted) { await updateApplication(id, { course, track, continuing }); revalidatePath("/admin"); return; }
  const books = booksFor(course, track, await roundFor(a.cohort), continuing);
  await updateApplication(id, { course, track, continuing, books, amount: calcAmount(books, a.pickup, a.discount) });
  revalidatePath("/admin");
}

// 기수 변경 (개별·일괄): 교재를 새 기수 회차로 다시 계산. 결과는 돌아갈 화면 주소에 붙여 보여줘요.
async function moveCohorts(ids: string[], target: string, force = false) {
  const [apps, all] = await Promise.all([getApplications(ids), listApplications()]);
  const round = await roundFor(target);
  const moved: string[] = [], changed: string[] = [], errors: string[] = [];
  for (const a of apps) {
    const plan = planCohortMove(a, target, round, all, force);
    if (!plan.ok) { errors.push(plan.error); continue; }
    await updateApplication(a.id, plan.patch);
    moved.push(a.name);
    if (plan.amountChanged) changed.push(`${a.name}(${a.amount.toLocaleString("ko-KR")}→${plan.patch.amount.toLocaleString("ko-KR")}원)`);
  }
  revalidatePath("/admin", "layout");
  return { moved, changed, errors };
}

function backWith(fd: FormData, r: { moved: string[]; changed: string[]; errors: string[] }, target: string) {
  const back = clean(fd.get("back"));
  const url = new URL(back.startsWith("/admin") ? back : "/admin", "http://x");
  url.searchParams.set("mv", `${target}|${r.moved.length}|${r.changed.join(", ")}|${r.errors.join(" / ")}`);
  return `${url.pathname}?${url.searchParams}`;
}

export async function changeCohort(fd: FormData) {
  if (!(await isAdmin())) return;
  const target = clean(fd.get("cohort"));
  const r = await moveCohorts([clean(fd.get("id"))], target, clean(fd.get("force")) === "1");
  redirect(backWith(fd, r, target));
}

export async function bulkChangeCohort(fd: FormData) {
  if (!(await isAdmin())) return;
  const ids = checkedIds(fd);
  const target = clean(fd.get("cohort"));
  if (ids.length === 0) return;
  const r = await moveCohorts(ids, target, clean(fd.get("force")) === "1");
  redirect(backWith(fd, r, target));
}

// 수강 시간(오전반/저녁반) 바꾸기. 시간 미정으로 되돌릴 수는 없어요.
export async function changeSlot(fd: FormData) {
  if (!(await isAdmin())) return;
  const slot = clean(fd.get("slot"));
  if (!isTimeSlot(slot)) return; // 오전반/저녁반 중 하나만 (시간 미정 없음)
  await updateApplication(clean(fd.get("id")), { slot });
  revalidatePath("/admin");
  revalidatePath("/admin/roster");
}

// 테스트·중복 신청 삭제
export async function removeApplication(fd: FormData) {
  if (!(await isAdmin())) return;
  await deleteApplication(clean(fd.get("id")));
  revalidatePath("/admin");
}

// ── 숙제 스티커 ────────────────────────────────
export async function markHomeworkDone(fd: FormData) {
  if (await isViewOnly()) return;
  const id = clean(fd.get("app_id"));
  const day = clean(fd.get("day"));
  const ids = await getStudentIds();
  if (!ids.includes(id) || !/^\d{4}-\d{2}-\d{2}$/.test(day) || day > todayKST()) return;
  const [app] = await getApplications([id]);
  if (!app || !canWatch(app)) return;
  const savedDays = await calendarDaysOf(app); // 공휴일 제외 (lib/classCalendar 한곳)
  if (homeworkAssignmentDays(savedDays)[0] !== day) return; // 사진 없이 별 받기는 개강일(그 반 첫 수업일)만 (2026-12-08 Vella)
  // 그 주 마지막 수업 숙제는 다음 수업일까지 별로 인정해요 (lib/schedule.ts homeworkDeadlineDay)
  await addHomeworkSticker(app.id, day, homeworkStampTime(day, savedDays) ?? undefined);
  revalidatePath("/class");
}

// 숙제 사진 제출 (SQL 55, 2026-12-01): 휴대폰에서 줄인 사진(최대 5장) → 서버에서 한 번 더 정리(JPEG, 긴 쪽 1600px)해 비공개 보관함에 저장.
// 권한·날짜 검사는 [별 받기](markHomeworkDone)와 같아요. 기한 안이면 별로 인정되는 시각으로 적어요.
export async function submitHomeworkPhotos(fd: FormData): Promise<{ error?: string } | void> {
  if (await isViewOnly()) return { error: "보기 전용 화면에서는 올릴 수 없어요." };
  const id = clean(fd.get("app_id"));
  const day = clean(fd.get("day"));
  const ids = await getStudentIds();
  if (!ids.includes(id) || !/^\d{4}-\d{2}-\d{2}$/.test(day) || day > todayKST()) return { error: "다시 로그인한 뒤 올려 주세요." };
  const [app] = await getApplications([id]);
  if (!app || !canWatch(app)) return { error: "수강 정보를 확인하지 못했어요." };
  const savedDays = await calendarDaysOf(app);
  if (!homeworkAssignmentDays(savedDays).includes(day)) return { error: "숙제가 없는 날이에요." };
  const files = fd.getAll("photo").filter((x): x is File => x instanceof File && x.size > 0);
  if (files.length < 1 || files.length > HW_PHOTO_MAX) return { error: `사진은 ${HW_PHOTO_MAX}장까지 올릴 수 있어요.` }; // 날마다 장수(제출하기 수)는 화면에서 안내 · 서버는 가장 큰 한도만 봐요
  if (files.some((f) => f.size > 3 * 1024 * 1024)) return { error: "사진이 너무 커요. 다시 골라 주세요." };
  const sharp = (await import("sharp")).default;
  let images: Buffer[];
  try {
    images = await Promise.all(files.map(async (f) => sharp(Buffer.from(await f.arrayBuffer())).rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 72 }).toBuffer()));
  } catch {
    return { error: "사진 파일이 아니에요. 사진을 다시 골라 주세요." };
  }
  // 녹음 숙제가 있는 날은 사진 + 녹음 둘 다 내야 별 (SQL 111)
  const needAudio = recordingDue((await listHomeworkPosts(app.cohort)).filter((p) => p.day <= todayKST()), app, day, await calendarDaysOf({ cohort: app.cohort, course: app.course, track: "all" }));
  await saveHomeworkPhotos(app.id, app.cohort, day, images, homeworkStampTime(day, savedDays) ?? undefined, needAudio);
  revalidatePath("/class");
}

// 관리자: 숙제 글에 사진 붙이기·빼기 (SQL 56, 숙제마다 4장까지)
export async function addHomeworkPostPhotos(fd: FormData): Promise<{ error?: string } | void> {
  if (!(await isAdmin())) return { error: "관리자 로그인이 필요해요." };
  const cohort = clean(fd.get("cohort"));
  const course = clean(fd.get("course"));
  const day = clean(fd.get("day"));
  if (!/^\d{4}-\d{2}$/.test(cohort) || !/^\d{4}-\d{2}-\d{2}$/.test(day) || (course !== "start" && course !== "solve")) return { error: "다시 시도해 주세요." };
  const files = fd.getAll("photo").filter((x): x is File => x instanceof File && x.size > 0);
  const have = (await listHomeworkPosts(cohort)).find((x) => x.course === course && x.day === day)?.photos?.length ?? 0;
  if (files.length < 1 || have + files.length > 4) return { error: "사진은 숙제마다 4장까지예요." };
  const sharp = (await import("sharp")).default;
  let images: Buffer[];
  try {
    images = await Promise.all(files.map(async (f) => sharp(Buffer.from(await f.arrayBuffer())).rotate().resize({ width: 1800, height: 1800, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer()));
  } catch {
    return { error: "사진 파일이 아니에요." };
  }
  await savePostPhotos(cohort, course, day, images);
  revalidatePath("/admin/stamps");
  revalidatePath("/class");
}
export async function removeHomeworkPostPhoto(cohort: string, course: "start" | "solve", day: string, path: string) {
  if (!(await isAdmin())) return;
  if (!path.startsWith(`${cohort}/_posts/${course}-${day}-`)) return;
  await dropPostPhoto(cohort, course, day, path);
  revalidatePath("/admin/stamps");
  revalidatePath("/class");
}

// 관리자: 숙제 사진의 한 지점에 코멘트 남기기·지우기 (SQL 60). x·y = 사진 안 위치(0~1).
export async function addPhotoComment(appId: string, day: string, path: string, x: number, y: number, body: string): Promise<{ id: string } | { error: string }> {
  if (!(await isAdmin())) return { error: "관리자 로그인이 필요해요." };
  const text = body.replace(/\r/g, "").trim().slice(0, 300);
  if (!text) return { error: "코멘트를 써 주세요." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !path.startsWith(`${day.slice(0, 7)}/${appId}/`) || !(x >= 0 && x <= 1 && y >= 0 && y <= 1)) return { error: "다시 시도해 주세요." };
  const f = await saveHomeworkFeedback({ app_id: appId, day, photo_path: path, x, y, body: text });
  revalidatePath("/class");
  return { id: f.id };
}
export async function removePhotoComment(id: string) {
  if (!(await isAdmin())) return;
  await dropHomeworkFeedback(id);
  revalidatePath("/class");
}

// 관리자: 돌아간 숙제 사진을 90도 돌려 저장 (검사 화면 [돌리기], 코멘트 위치도 함께 돌아가요)
export async function rotatePhoto(appId: string, day: string, path: string, turn: 1 | -1): Promise<{ path: string; url: string } | { error: string }> {
  if (!(await isAdmin())) return { error: "관리자 로그인이 필요해요." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !path.startsWith(`${day.slice(0, 7)}/${appId}/`) || (turn !== 1 && turn !== -1)) return { error: "다시 시도해 주세요." };
  try {
    const res = await rotateHomeworkPhoto(appId, day, path, turn);
    if (!res) return { error: "사진을 돌리지 못했어요. 새로 고침 후 다시 눌러 주세요." };
    revalidatePath("/class");
    return res;
  } catch {
    return { error: "사진을 돌리지 못했어요. 다시 눌러 주세요." };
  }
}

// 관리자: 사진을 보고 넘김 → 검사 완료. 코멘트 없이 넘긴 숙제는 '참 잘했어요' 도장 (2026-12-02 Vella)
export async function reviewHomework(appId: string, day: string, hasComment: boolean) {
  if (!(await isAdmin())) return;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
  await setHomeworkReview(appId, day, hasComment ? null : "good");
  revalidatePath("/class");
}
// 학생: 쌤 코멘트에 답글 (코멘트 하나에 한 번, 고쳐 쓸 수 있어요)
export async function replyToPhotoComment(feedbackId: string, text: string): Promise<{ ok?: true; error?: string }> {
  if (await isViewOnly()) return { error: "보기 전용 화면에서는 쓸 수 없어요." };
  const ids = await getStudentIds();
  const ok = await setFeedbackReply(feedbackId, ids, text.replace(/\r/g, "").trim().slice(0, 300));
  if (!ok) return { error: "다시 로그인한 뒤 써 주세요." };
  revalidatePath("/class");
  return { ok: true };
}

// 문풀반 스터디 인증 올리기 (SQL 73·75): 조장이 대표로 — 사진 1~3장(고칠 때는 사진 없이도 돼요) + 함께한 조원 + 막힌 문제 번호.
export async function submitStudyProof(fd: FormData): Promise<{ ok?: true; error?: string }> {
  if (await isViewOnly()) return { error: "보기 전용 화면에서는 올릴 수 없어요." };
  const id = clean(fd.get("app_id"));
  const day = clean(fd.get("day"));
  const ids = await getStudentIds();
  if (!ids.includes(id) || !/^\d{4}-\d{2}-\d{2}$/.test(day) || day > todayKST()) return { error: "다시 로그인한 뒤 올려 주세요." };
  const [app] = await getApplications([id]);
  if (!app || !canWatch(app) || !studyEligible(app)) return { error: "문풀반 RC 수강생만 올릴 수 있어요." };
  if (!(await calendarDaysOf(app)).includes(day)) return { error: "수업이 있는 날짜를 골라 주세요." };
  const files = fd.getAll("photo").filter((x): x is File => x instanceof File && x.size > 0);
  const had = (await listMyStudyProofs([app.id])).some((x) => x.day === day);
  if (files.length > 1) return { error: "사진은 1장만 올려 주세요." };
  const scope = clean(fd.get("scope")).replace(/\s+/g, " ").slice(0, 60);
  if (!scope) return { error: "스터디한 범위를 적어 주세요." };
  if (files.length === 0 && !had) return { error: "스터디 사진을 올려 주세요." };
  if (files.some((f) => f.size > 3 * 1024 * 1024)) return { error: "사진이 너무 커요. 다시 골라 주세요." };
  let images: Buffer[] = [];
  if (files.length) {
    const sharp = (await import("sharp")).default;
    try {
      images = await Promise.all(files.map(async (f) => sharp(Buffer.from(await f.arrayBuffer())).rotate().resize({ width: 1400, height: 1400, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 72 }).toBuffer()));
    } catch {
      return { error: "사진 파일이 아니에요. 사진을 다시 골라 주세요." };
    }
  }
  const self = fd.get("self") === "1"; // 셀프 스터디: 혼자 했으니 조원 칸은 비워요
  await saveStudyProof({ app_id: app.id, cohort: app.cohort, day, stuck: clean(fd.get("stuck")).replace(/\r/g, "").slice(0, 120), members: self ? "" : clean(fd.get("members")).replace(/\s+/g, " ").slice(0, 120), scope, self, share_ok: true }, images);
  revalidatePath("/class/study");
  return { ok: true };
}
// 관리자: 스터디 사진을 소개 화면(둘러보기 · YBM 서면센터)에 올리기 / 내리기
export async function toggleStudyFeature(fd: FormData) {
  if (!(await isAdmin())) return;
  await setStudyFeatured(clean(fd.get("id")), clean(fd.get("path")), fd.get("on") === "1");
  revalidatePath("/admin/study");
  revalidatePath("/admin/tests");
  revalidatePath("/tour/center");
}
export async function removeStudyProof(fd: FormData) {
  if (await isViewOnly()) return;
  const day = clean(fd.get("day"));
  const ids = await getStudentIds();
  if (ids.length && /^\d{4}-\d{2}-\d{2}$/.test(day)) await deleteStudyProof(ids, day);
  revalidatePath("/class/study");
}

// 풀이 듣고 싶은 문제 보내기 (SQL 68): 숙제 글에 적힌 번호 중에서 고른 것만 저장해요. 다시 보내면 바뀌어요(비워 보내면 요청 없음).
export async function saveSolveRequests(appId: string, course: string, day: string, picks: Record<string, number[]>): Promise<{ ok?: true; error?: string }> {
  if (await isViewOnly()) return { error: "보기 전용 화면에서는 보낼 수 없어요." };
  const ids = await getStudentIds();
  if (!ids.includes(appId) || !/^\d{4}-\d{2}-\d{2}$/.test(day) || (course !== "start" && course !== "solve")) return { error: "다시 로그인한 뒤 보내 주세요." };
  const [app] = await getApplications([appId]);
  if (!app || !canWatch(app) || (app.course !== "intensive" && app.course !== course)) return { error: "수강 정보를 확인하지 못했어요." };
  const post = (await listHomeworkPosts(app.cohort)).find((x) => x.course === course && x.day === day && x.day <= todayKST());
  if (!post) return { error: "숙제 글을 찾지 못했어요." };
  await saveHomeworkRequest({ app_id: app.id, cohort: app.cohort, course, day, picks: cleanPicks(requestItems(post.body, app.track), picks ?? {}) });
  revalidatePath("/class");
  return { ok: true };
}

// 관리자: 학생 특이사항(쌤만 보는 메모, 개인번호별 · SQL 63)
// 학생: 교재 수령 날짜 다시 고르기 — settings pickup_repick(쉼표로 이은 신청 id)에 적힌 신청만 한 번 (2026-12-17 Vella: 수령 시작일 전 날짜를 이미 고른 학생 예외).
// 본인 신청 · 불라방 데스크 수령 · 납부 완료 · 수령 시작일(개강 일주일 전) 이후 날짜만. 저장하면 목록에서 빠져 다시 못 바꿔요.
export async function repickPickup(id: string, date: string, time: string): Promise<{ ok?: true; error?: string }> {
  if (await isViewOnly()) return { error: "보기 전용 중에는 바꿀 수 없어요." };
  const { apps } = await activeStudentApps();
  const a = apps.find((x) => x.id === id);
  const allowed = (await getSetting("pickup_repick")).split(",").map((x) => x.trim()).filter(Boolean);
  if (!a || !allowed.includes(a.id) || a.kind !== "online" || a.pickup !== "classroom" || a.status !== "paid") return { error: "수령 날짜를 바꿀 수 없는 신청이에요. Vella쌤에게 문의해 주세요." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`))) return { error: "날짜를 골라 주세요." };
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return { error: "시간을 골라 주세요." };
  const minDay = deskMinDay(a.cohort, todayKST(), await cohortFirstDay(a.cohort).catch(() => null));
  if (date < minDay) return { error: `${dayLabel(minDay)} 이후 날짜로 골라 주세요.` };
  const closed = deskTimeError(date, time, nowKstMinute());
  if (closed) return { error: closed };
  await updateApplication(a.id, { pickup_date: date, pickup_time: time });
  await setSetting("pickup_repick", allowed.filter((x) => x !== a.id).join(","));
  revalidatePath("/class"); revalidatePath(`/my/${a.id}`); revalidatePath("/admin/delivery");
  return { ok: true };
}

// 학생: 이미 신청한 현장 학생이 문자 링크에서 데스크 미리 수령 날짜를 직접 골라요 — 한 번만, 그 뒤에는 쌤만 (2026-12-28 Vella)
export async function pickEarlyPickup(id: string, date: string, time: string): Promise<{ ok?: true; error?: string }> {
  if (await isViewOnly()) return { error: "보기 전용 중에는 바꿀 수 없어요." };
  const { apps } = await activeStudentApps();
  const a = apps.find((x) => x.id === id);
  if (!a || !canPickEarly(a)) return { error: "수령 날짜를 고를 수 없는 신청이에요. Vella쌤에게 문의해 주세요." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`))) return { error: "날짜를 골라 주세요." };
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return { error: "시간을 골라 주세요." };
  const minDay = deskMinDay(a.cohort, todayKST(), await cohortFirstDay(a.cohort).catch(() => null));
  if (date < minDay) return { error: `${dayLabel(minDay)} 이후 날짜로 골라 주세요.` };
  const closed = deskTimeError(date, time, nowKstMinute());
  if (closed) return { error: closed };
  // 이미 수업에 나온 학생은 강의실에서 교재를 받았어요
  if ((await listAttendance([a.id])).length > 0) return { error: "이미 수업에 출석해서 교재를 받은 것으로 되어 있어요. 아니라면 Vella쌤에게 알려 주세요." };
  await updateApplication(a.id, { pickup_date: date, pickup_time: time });
  revalidatePath("/class"); revalidatePath(`/my/${a.id}`); revalidatePath("/admin/delivery"); revalidatePath("/admin/roster");
  return { ok: true };
}

// 관리자: 불라방 데스크 수령 희망 날짜·시간 바꾸기 ([불라방] 현장 수령 표, 2026-12-17 Vella: 학생은 못 바꾸고 쌤만)
export async function setPickupWhen(id: string, date: string, time: string): Promise<{ ok?: true; error?: string }> {
  if (!(await isAdmin())) return { error: "관리자 로그인이 필요해요." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`))) return { error: "날짜를 골라 주세요." };
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return { error: "시간을 골라 주세요." };
  const [a] = await getApplications([id]);
  if (!a || a.pickup !== "classroom") return { error: "데스크 수령 신청이 아니에요." }; // 현장 학생은 날짜를 넣으면 데스크 미리 수령이 돼요
  await updateApplication(id, { pickup_date: date, pickup_time: time });
  // 쌤이 고쳐 주면 '다시 고르기' 예외도 끝나요
  const repick = (await getSetting("pickup_repick")).split(",").map((x) => x.trim()).filter(Boolean);
  if (repick.includes(id)) await setSetting("pickup_repick", repick.filter((x) => x !== id).join(","));
  revalidatePath("/admin/delivery");
  revalidatePath("/admin/roster");
  revalidatePath(`/admin/students/${id}`);
  return { ok: true };
}

// 관리자: 현장 학생의 데스크 미리 수령을 취소하고 첫 수업 날 강의실 지급으로 되돌려요 (받기 전까지만)
export async function clearOnsitePickup(id: string): Promise<{ ok?: true; error?: string }> {
  if (!(await isAdmin())) return { error: "관리자 로그인이 필요해요." };
  const [a] = await getApplications([id]);
  if (!a || a.kind !== "onsite" || !a.pickup_date) return { error: "데스크 미리 수령 신청이 아니에요." };
  if (a.status === "shipped") return { error: "이미 교재를 받은 학생이에요." };
  await updateApplication(id, { pickup_date: null, pickup_time: null });
  revalidatePath("/admin/delivery");
  revalidatePath("/admin/roster");
  revalidatePath(`/admin/students/${id}`);
  return { ok: true };
}

export async function saveStudentAdminNote(no: string, note: string): Promise<{ ok?: true; error?: string }> {
  if (!(await isAdmin())) return { error: "관리자 로그인이 필요해요." };
  if (!/^[1-9][0-9]{5}$/.test(no)) return { error: "개인번호가 없는 학생이에요." };
  await saveStudentNote(no, note.replace(/\r/g, "").trim().slice(0, 500));
  revalidatePath("/admin/students");
  return { ok: true };
}

// 관리자: 잠재 고객 상태·메모 (관리 [운영], SQL 101). 계정 번호별.
export async function saveLead(accountId: string, status: string, note: string): Promise<{ ok?: true; error?: string }> {
  if (!(await isAdmin())) return { error: "관리자 로그인이 필요해요." };
  if (!accountId || accountId.length > 80) return { error: "저장할 사람을 찾지 못했어요." };
  if (status !== "todo" && status !== "contacted" && status !== "joined" && status !== "pass") return { error: "상태를 다시 골라 주세요." };
  try {
    await saveLeadNote({ account_id: accountId, status, note: note.replace(/\s+/g, " ").trim().slice(0, 200) || null });
  } catch {
    return { error: "저장하지 못했어요. 다시 눌러 주세요." };
  }
  return { ok: true };
}

// 관리자: 그날 숙제 글 올리기 (반별: 시작반·문풀반, 속성반은 둘 다 봐요)
export async function saveHomeworkPosts(fd: FormData) {
  if (!(await isAdmin())) return;
  const cohort = clean(fd.get("cohort"));
  const day = clean(fd.get("day"));
  if (!/^\d{4}-\d{2}$/.test(cohort) || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
  for (const course of ["start", "solve"] as const) {
    if (!fd.has(`body_${course}`)) continue;
    await saveHomeworkPost(cohort, course, day, fixBookNames(course, String(fd.get(`body_${course}`) ?? "").replace(/\r/g, "").trim()).slice(0, 2000));
  }
  // 답안 확인 링크 (반별 · 그 달 내내 같은 블로그 글): https 주소만, 비우면 버튼 없음
  for (const course of ["start", "solve"] as const) {
    if (!fd.has(`answer_${course}`)) continue;
    const url = clean(fd.get(`answer_${course}`));
    if (!url || /^https:\/\/\S+$/.test(url)) await setSetting(`answer_url:${cohort}:${course}`, url.slice(0, 500));
  }
  // 이전 버전 교재 학생 표시 + 그 학생들에게만 보일 단어 테스트 답안 링크 (lib/oldBook.ts)
  if (fd.has("old_answer")) {
    const url = clean(fd.get("old_answer"));
    if (!url || /^https:\/\/\S+$/.test(url)) await setSetting(oldAnswerKey(cohort), url.slice(0, 500));
    await setSetting(oldBookKey(cohort), oldBookIds(fd.getAll("old_ids").map(String).join(",")).filter((x) => /^[0-9a-f-]{36}$/i.test(x)).join(","));
  }
  revalidatePath("/admin/stamps");
  revalidatePath("/class");
}

export async function cancelMyHomeworkDone(fd: FormData) {
  if (await isViewOnly()) return;
  const id = clean(fd.get("app_id"));
  const day = clean(fd.get("day"));
  const ids = await getStudentIds();
  if (!ids.includes(id) || !/^\d{4}-\d{2}-\d{2}$/.test(day) || day > todayKST()) return;
  const [app] = await getApplications([id]);
  if (!app || !canWatch(app)) return;
  const savedDays = await calendarDaysOf(app); // 공휴일 제외 (lib/classCalendar 한곳)
  if (!homeworkAssignmentDays(savedDays).includes(day)) return;
  await deleteHomeworkSticker(app.id, day);
  revalidatePath("/class");
}

export async function cancelHomeworkSticker(fd: FormData) {
  if (!(await isAdmin())) return;
  const id = clean(fd.get("id"));
  const day = clean(fd.get("day"));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
  await deleteHomeworkSticker(id, day);
  revalidatePath("/admin/stamps");
  revalidatePath("/class");
}

// 관리자: 숙제 칸을 누를 때마다 [없음 → ⭐ 숙제 → 없음]. 늦은 숙제(✓)도 누르면 ⭐로 바뀌어요.
// 관리자가 붙인 ⭐는 제출 시각과 상관없이 별로 인정돼요 (그 수업일 시각으로 기록).
export async function cycleHomework(fd: FormData) {
  if (!(await isAdmin())) return;
  const id = clean(fd.get("id"));
  const day = clean(fd.get("day"));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
  const rec = (await listStamps([id], true)).homework.find((x) => x.day === day);
  if (rec?.pending) { await setHomeworkStar(id, day); revalidatePath("/admin", "layout"); revalidatePath("/class"); return; } // 사진·녹음 중 하나만 낸 기록: 쌤이 누르면 별로 인정
  // 학생이 사진으로 낸 숙제(별)는 실수로 눌러도 지우지 않아요 (사진이 함께 지워지니까요)
  if (rec && isHomeworkStickerEligible(day, rec.created_at) && (rec.photos?.length ?? 0) > 0) { revalidatePath("/admin/stamps"); return; }
  if (rec && isHomeworkStickerEligible(day, rec.created_at)) await deleteHomeworkSticker(id, day);
  else await setHomeworkStar(id, day);
  revalidatePath("/admin", "layout");
  revalidatePath("/class");
}

// 예전에 저장한 숙제 사진을 지난 기수 기준으로 정리해요.
export async function cleanupPhotos(): Promise<void> {
  if (!(await isAdmin())) return;
  await deletePhotosBefore(await classCohortNow()); // 모집 기수를 앞당겨도 지금 수업 중인 달 사진은 남아요
  revalidatePath("/admin/stamps");
}

// 관리자가 현황표에서 출석을 직접 보정해요.
export async function markAttendanceManual(fd: FormData) {
  if (!(await isAdmin())) return;
  const id = clean(fd.get("id"));
  const day = clean(fd.get("day"));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
  const app = await getApplication(id);
  if (!app || !canWatch(app) || app.cohort !== (await classCohortNow())) return;
  await addAttendance(app.id, day);
  revalidatePath("/admin/stamps");
}

// 관리자 출결표: 칸을 누를 때마다 출석 → 지각 → 결석 → 출석 순서로 바꿔요.
export async function cycleAttendance(fd: FormData) {
  if (!(await isAdmin())) return;
  const id = clean(fd.get("id"));
  const day = clean(fd.get("day"));
  const target = await getApplication(id);
  if (!target || !canWatch(target)) return; // 입금 전 학생은 출석할 수 없어요 (2026-12-30 Vella)
  const rec = (await listStamps([id])).attendance.find((x) => x.day === day);
  const next = !rec ? "present" : rec.late ? "absent" : "late";
  await setAttendanceState(id, day, next);
  revalidatePath("/admin/stamps");
  revalidatePath("/class");
}

// ── 명단에서 체크한 여러 건 한 번에 ───────────────
const checkedIds = (fd: FormData) => fd.getAll("ids").map(clean).filter(Boolean);

// 체크한 학생들에게 그날 출석(+숙제) 스티커를 한 번에 붙여요. (QR이 안 됐던 날 보정용)
export async function bulkStamp(fd: FormData) {
  if (!(await isAdmin())) return;
  const day = clean(fd.get("day"));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day > todayKST()) return;
  const withHomework = clean(fd.get("what")) === "both";
  const apps = (await getApplications(checkedIds(fd))).filter(canWatch);
  for (const a of apps) {
    await addAttendance(a.id, day);
    if (withHomework) await addHomeworkSticker(a.id, day, `${day}T12:00:00+09:00`);
  }
  revalidatePath("/admin/stamps");
  revalidatePath("/class");
}

export async function bulkRemove(fd: FormData) {
  if (!(await isAdmin())) return;
  await deleteApplications(checkedIds(fd));
  revalidatePath("/admin");
}

export async function bulkConfirmPayment(fd: FormData) {
  if (!(await isAdmin())) return;
  const ids = checkedIds(fd);
  if (ids.length === 0) return;
  const apps = await getApplications(ids);
  const pendingIds = apps.filter((app) => app.status === "pending").map((app) => app.id);
  await updateApplications(pendingIds, { status: "paid" });
  // 같은 입금자명·금액의 '신청서 없는 입금'이 있으면 함께 정리해요 (목록에 남아 헷갈리지 않게)
  await safe("settleWaitingDeposits", () => settleWaitingDeposits(apps.filter((app) => pendingIds.includes(app.id))), 0);
  revalidatePath("/admin");
}

// 불라방 교재: 체크한 학생 중 납부 완료 상태만 수령·발송 완료로 바꿔요.
export async function bulkMarkBooksDone(fd: FormData) {
  if (!(await isAdmin())) return;
  const all = checkedIds(fd);
  if (all.length === 0) return;
  // "ybm:"로 시작하면 YBM 인강 주문, 나머지는 학원 불라방 신청이에요.
  const ybmIds = all.filter((v) => v.startsWith("ybm:")).map((v) => v.slice(4));
  const ids = all.filter((v) => !v.startsWith("ybm:"));
  if (ids.length > 0) {
    const apps = await getApplications(ids);
    const ready = apps.filter((app) => app.status === "paid" && (app.kind === "online" || isDeskPickup(app))).map((app) => app.id);
    await updateApplications(ready, { status: "shipped" });
  }
  if (ybmIds.length > 0) {
    const ready = (await listYbmOrders()).filter((o) => ybmIds.includes(o.id) && o.status === "paid").map((o) => o.id);
    await updateYbmOrders(ready, { status: "shipped", shipped_at: new Date().toISOString() });
  }
  revalidatePath("/admin/delivery");
  revalidatePath("/admin");
}

export async function bulkChangeSlot(fd: FormData) {
  if (!(await isAdmin())) return;
  const slot = clean(fd.get("slot"));
  if (!isTimeSlot(slot)) return;
  await updateApplications(checkedIds(fd), { slot });
  revalidatePath("/admin");
  revalidatePath("/admin/roster");
}

export async function bulkChangeClass(fd: FormData) {
  if (!(await isAdmin())) return;
  const ids = checkedIds(fd);
  const [course, track] = clean(fd.get("class")).split(":") as [CourseId, Track];
  if (ids.length === 0 || !Object.hasOwn(COURSES, course) || !COURSES[course].tracks.includes(track)) return;
  // 교재는 기수 회차와 이어듣기 여부에 따라 달라서 신청별로 다시 계산해요.
  const apps = await getApplications(ids);
  for (const a of apps) {
    const continuing = course === "start" && isAlt(track) && a.continuing;
    if (a.books_adjusted) { await updateApplication(a.id, { course, track, continuing }); continue; } // 교재 조정 신청은 교재 그대로
    const books = booksFor(course, track, await roundFor(a.cohort), continuing);
    await updateApplication(a.id, { course, track, continuing, books, amount: calcAmount(books, a.pickup, a.discount) });
  }
  revalidatePath("/admin");
}

// ── 스티커판 완성 선물 ───────────────────────────
// 학생: 🎁 선물 뽑기. 수업 기수 신청 중 선물 대상(격일반 제외)이고 스티커판 완성, 마지막 수업일 당일만.
// 학생 1명(같은 로그인)당 기수마다 1번. 이미 뽑았으면 같은 결과를 돌려줘요.
export async function drawMyGift(): Promise<{ draw?: GiftDraw; error?: string }> {
  if (await isViewOnly()) return { error: VIEW_ONLY };
  const { apps } = await activeStudentApps();
  const { cohort, apps: mine } = await classAppsFor(apps.filter(canWatch));
  if (!cohort || mine.length === 0) return { error: "강의실에 로그인해 주세요." };
  const key = studentKeyOf(mine);
  const already = await getGiftDraw(cohort, key);
  if (already) return { draw: already };
  const today = todayKST();
  const done = (await boardsFor(mine, today)).find((b) => b.eligible && b.status.complete);
  if (!done) return { error: "스티커판을 완성하면 선물을 뽑을 수 있어요." };
  if (!giftWindowOpen(done.status.last, today)) return { error: "선물 뽑기는 마지막 수업일에만 할 수 있어요." };
  const draw = await drawGift({ cohort, student_key: key, app_id: done.app.id, name: done.app.name, klass: klassText(done.app), kind: kindText(done.app), code: giftCode() });
  revalidatePath("/admin/stamps");
  return { draw };
}

// 관리자: 선물 추가·수정 (수량을 비우면 무제한 기본 선물)
export async function saveGiftAction(fd: FormData) {
  if (!(await isAdmin())) return;
  const cohort = clean(fd.get("cohort"));
  const name = clean(fd.get("name")).slice(0, 60);
  const q = clean(fd.get("quantity"));
  if (!/^\d{4}-\d{2}$/.test(cohort) || !name) return;
  const quantity = q === "" ? null : Math.max(0, Math.floor(Number(q)) || 0);
  await saveGiftItem({ id: clean(fd.get("id")) || undefined, cohort, name, quantity });
  revalidatePath("/admin/stamps");
}

export async function deleteGiftAction(fd: FormData) {
  if (!(await isAdmin())) return;
  await deleteGiftItem(clean(fd.get("id")));
  revalidatePath("/admin/stamps");
}

// 관리자: 선물 보냄 체크 (개별·일괄). sent=0이면 되돌려요.
export async function markGiftSent(fd: FormData) {
  if (!(await isAdmin())) return;
  // 한 줄의 [보냄] 버튼이면 그 한 명만, 아니면 체크한 사람 모두
  const one = clean(fd.get("one"));
  const [id, sent] = one ? one.split("|") : ["", ""];
  if (one) await setGiftSent([id], sent !== "0");
  else await setGiftSent(checkedIds(fd), clean(fd.get("sent")) !== "0");
  revalidatePath("/admin/stamps");
  revalidatePath("/class");
}

// ── 관리자 취소 처리 (기존 미입금자 정리용) ───────
// [취소 처리]: 입금 대기 신청 → 취소(admin). 관리 화면 '취소' 필터에서만 보여요.
export async function adminCancelApps(fd: FormData) {
  if (!(await isAdmin())) return;
  const one = clean(fd.get("id"));
  const ids = one ? [one] : checkedIds(fd);
  const pending = (await getApplications(ids)).filter((a) => a.status === "pending").map((a) => a.id);
  await updateApplications(pending, { status: "cancelled", cancelled_at: new Date().toISOString(), cancel_reason: "admin" });
  revalidatePath("/admin", "layout");
}

// [되살리기]: 취소 → 입금 대기, 30분 입금 타이머를 지금부터 새로 시작해요.
export async function adminReviveApps(fd: FormData) {
  if (!(await isAdmin())) return;
  const one = clean(fd.get("id"));
  const ids = one ? [one] : checkedIds(fd);
  const cancelled = (await getApplications(ids)).filter((a) => a.status === "cancelled").map((a) => a.id);
  await updateApplications(cancelled, { status: "pending", cancelled_at: null, cancel_reason: null, pending_from: new Date().toISOString() });
  revalidatePath("/admin", "layout");
}

// [납부 확인]: 취소된 신청을 바로 납부 완료로
export async function adminConfirmCancelledApps(fd: FormData) {
  if (!(await isAdmin())) return;
  const one = clean(fd.get("id"));
  const ids = one ? [one] : checkedIds(fd);
  const cancelled = (await getApplications(ids)).filter((a) => a.status === "cancelled").map((a) => a.id);
  await updateApplications(cancelled, { status: "paid", cancelled_at: null, cancel_reason: null });
  revalidatePath("/admin", "layout");
}

// 인강 주문: [취소 처리] / [되살리기] (택배 발송 목록의 "ybm:" 체크값)
export async function adminCancelYbm(fd: FormData) {
  if (!(await isAdmin())) return;
  const ids = fd.getAll("ids").map(clean).filter((v) => v.startsWith("ybm:")).map((v) => v.slice(4));
  const pending = (await listYbmOrders()).filter((o) => ids.includes(o.id) && o.status === "pending").map((o) => o.id);
  await updateYbmOrders(pending, { status: "cancelled", cancelled_at: new Date().toISOString(), cancel_reason: "admin" });
  revalidatePath("/admin", "layout");
}

export async function adminReviveYbm(fd: FormData) {
  if (!(await isAdmin())) return;
  const id = clean(fd.get("id"));
  const o = (await listYbmOrders()).find((x) => x.id === id && x.status === "cancelled");
  if (o) await updateYbmOrders([o.id], { status: "pending", cancelled_at: null, cancel_reason: null, pending_from: new Date().toISOString() });
  revalidatePath("/admin", "layout");
}

// ── 격일반 확인 필요: [바로 고치기] / [무시] ──
export async function fixAltIssue(fd: FormData) {
  if (!(await isAdmin())) return;
  const id = clean(fd.get("id"));
  const kind = clean(fd.get("kind"));
  const issue = (await currentAltIssues()).find((i) => i.app.id === id && i.kind === kind);
  if (!issue) return;
  const r = altFixResult(issue.app, issue, await roundFor(issue.app.cohort));
  await updateApplication(id, { track: r.track, continuing: r.continuing, books: r.books, amount: r.amount });
  revalidatePath("/admin", "layout");
}

export async function ignoreAltIssue(fd: FormData) {
  if (!(await isAdmin())) return;
  const id = clean(fd.get("id"));
  const list = new Set((await getSetting("alt_ignore")).split(",").filter(Boolean));
  list.add(id);
  await setSetting("alt_ignore", [...list].join(","));
  revalidatePath("/admin", "layout");
}


// ── 입금 기록 수동 연결 ([학생 연결]) ──
// 취소된 신청이면 되살려 납부 확인, 입금 기록은 resolved로 연결. 금액이 다르면 [교재 조정 후 확인] 또는 [금액 그대로 확인].
export async function linkDepositManual(fd: FormData) {
  if (!(await isAdmin())) return;
  const eventId = clean(fd.get("event_id"));
  const kind = clean(fd.get("kind"));
  const id = clean(fd.get("id"));
  const mode = clean(fd.get("mode"));
  const now = new Date().toISOString();
  const event = (await listDepositEvents(500)).find((e) => e.id === eventId);
  if (!event) return;
  if (kind === "ybm") {
    const o = (await listYbmOrders()).find((x) => x.id === id);
    if (!o || (o.status !== "pending" && o.status !== "cancelled")) return;
    await updateYbmOrders([o.id], { status: "paid", paid_at: now, cancelled_at: null, cancel_reason: null });
    await updateDepositEvent(eventId, { result: "resolved", ybm_order_id: o.id });
  } else {
    const [a] = await getApplications([id]);
    // 이미 납부 확인된 신청: 입금 기록만 이어요 (납부 상태·금액은 건드리지 않아요)
    if (a && mode === "record" && (a.status === "paid" || a.status === "shipped")) {
      await updateDepositEvent(eventId, { result: "resolved", application_id: a.id });
      revalidatePath("/admin", "layout");
      redirect("/admin?linked=1");
    }
    if (!a || (a.status !== "pending" && a.status !== "cancelled")) return;
    if (mode === "adjust") {
      const r = adjustedBooks(a, await roundFor(a.cohort), fd.getAll("book").map(String));
      // 고른 교재 금액이 입금액과 같을 때만 확인해요
      if (r.amount !== event.amount) redirect(`/admin/deposit/${eventId}?q=${encodeURIComponent(clean(fd.get("q")))}&err=${encodeURIComponent(`고른 교재 금액(${r.amount.toLocaleString("ko-KR")}원)이 입금액(${event.amount.toLocaleString("ko-KR")}원)과 달라요.`)}`);
      await updateApplication(a.id, { books: r.books, amount: r.amount, books_adjusted: true });
    }
    await updateApplications([a.id], { status: "paid", cancelled_at: null, cancel_reason: null });
    await updateDepositEvent(eventId, { result: "resolved", application_id: a.id });
  }
  revalidatePath("/admin", "layout");
  redirect("/admin?linked=1");
}

// ── 신청 [관리] '교재 직접 수정' (관리자만) ──
export async function adjustBooksAction(fd: FormData) {
  if (!(await isAdmin())) return;
  const [a] = await getApplications([clean(fd.get("id"))]);
  if (!a) return;
  const r = adjustedBooks(a, await roundFor(a.cohort), fd.getAll("book").map(String));
  if (r.books.length === 0) return;
  await updateApplication(a.id, { books: r.books, amount: r.amount, books_adjusted: true });
  revalidatePath("/admin", "layout");
}


// ── 첫토익 모의고사 성적 연결 (관리 [모의고사], 설계서 8장) ──
// 고른 학생(개인번호)으로 연결하면 'manual'(선생님 연결): 같은 결과가 다시 와도 연결을 바꾸지 않아요.
// 칸 이름: pick:<result_id> = 고른 개인번호(라디오), typed:<result_id> = 직접 적은 개인번호
export async function linkExamResults(fd: FormData) {
  if (!(await isAdmin())) return;
  const pairs = new Map<string, string>();
  for (const [key, raw] of fd.entries()) {
    const v = clean(raw);
    if (!isStudentNo(v)) continue;
    if (key.startsWith("pick:") && !pairs.has(key.slice(5))) pairs.set(key.slice(5), v);
    if (key.startsWith("typed:")) pairs.set(key.slice(6), v); // 직접 적은 번호가 우선
  }
  if (pairs.size === 0) return;
  const real = new Set((await namesByStudentNo([...pairs.values()])).keys()); // 실제로 있는 학생 번호만 (비수강생 포함)
  for (const [id, no] of pairs) if (real.has(no)) await updateExamResult(id, { linked_no: no, match_status: "manual", match_note: "선생님 연결" });
  revalidatePath("/admin/scores");
  revalidatePath("/class/scores");
}
// 가입하지 않은 비수강생의 답안: '확인 필요'에서 빼고 '비수강생 · 가입 전'으로 둬요 (연결된 학생 없음).
// 나중에 그 사람이 카카오·구글로 가입하면 [받은 성적]에서 [연결 풀기] → 확인 필요 후보에서 골라 연결해요.
export async function markExamGuests(fd: FormData) {
  if (!(await isAdmin())) return;
  for (const id of fd.getAll("guest").map(clean).filter(Boolean)) {
    await updateExamResult(id, { linked_no: null, match_status: "manual", match_note: "비수강생 · 가입 전" });
  }
  revalidatePath("/admin/scores");
}
// 버튼 하나로 바로 처리 (버튼에 함수 동작(formAction)을 쓰면 버튼의 name·value가 전송되지 않아서 id를 bind로 넘겨요)
export async function markExamGuest(id: string) {
  const fd = new FormData(); fd.set("guest", id);
  await markExamGuests(fd);
}
export async function removeExamResult(id: string) {
  const fd = new FormData(); fd.set("del", id);
  await removeExamResults(fd);
}
export async function unlinkExamResult(fd: FormData) {
  if (!(await isAdmin())) return;
  await updateExamResult(clean(fd.get("unlink")), { linked_no: null, match_status: "review", match_note: "선생님이 연결을 풀었어요" });
  revalidatePath("/admin/scores");
  revalidatePath("/class/scores");
}
export async function removeExamResults(fd: FormData) {
  if (!(await isAdmin())) return;
  await deleteExamResults(fd.getAll("del").map(clean));
  revalidatePath("/admin/scores");
  revalidatePath("/class/scores");
}


// ── 학생 '내 정보' (처음 로그인 뒤 한 장에 한 질문, SQL 44) ──
// 저장한 뒤 다음 질문으로 (edit=1이면 '내 정보'로 돌아가요). 강사 '학생 화면 보기' 중에는 저장하지 않아요.
async function profileNo(): Promise<string | null> {
  if (await isViewOnly()) return null;
  const { apps } = await activeStudentApps();
  if (apps.length === 0) return null;
  return ensureStudentNo(apps);
}
const afterProfile = (fd: FormData) => redirect(clean(fd.get("edit")) === "1" ? "/me?saved=1" : "/welcome");

export async function saveProfilePhone(_: FormState, fd: FormData): Promise<FormState> {
  const phone = cleanPhone(clean(fd.get("phone")));
  if (!phone) return { error: "휴대폰 번호를 정확히 입력해 주세요. (예: 010-1234-5678)" };
  const no = await profileNo();
  if (!no) return { error: (await isViewOnly()) ? VIEW_ONLY : "먼저 로그인해 주세요." };
  await saveStudentProfile(no, { phone });
  afterProfile(fd);
  return {};
}
export async function saveProfileTarget(_: FormState, fd: FormData): Promise<FormState> {
  const target = cleanTarget(clean(fd.get("target")));
  if (!target) return { error: "목표 점수를 10~990 사이 숫자로 적어 주세요." };
  const no = await profileNo();
  if (!no) return { error: (await isViewOnly()) ? VIEW_ONLY : "먼저 로그인해 주세요." };
  await saveStudentProfile(no, { target_score: target });
  afterProfile(fd);
  return {};
}
export async function saveProfileReasons(_: FormState, fd: FormData): Promise<FormState> {
  const reasons = cleanReasons(fd.getAll("reason").map(clean));
  if (reasons.length === 0) return { error: "하나 이상 골라 주세요." };
  const no = await profileNo();
  if (!no) return { error: (await isViewOnly()) ? VIEW_ONLY : "먼저 로그인해 주세요." };
  const note = clean(fd.get("note")).slice(0, 100);
  await saveStudentProfile(no, { reasons, reason_note: reasons.includes("etc") && note ? note : null });
  afterProfile(fd);
  return {};
}
// '카카오·구글 연결'은 나중에 (7일 동안 다시 묻지 않아요, '내 정보'에서 언제든 연결)
export async function skipLinkStep() {
  (await cookies()).set(LINK_LATER_COOKIE, "1", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 7 });
  redirect("/welcome");
}


// 모의고사 회차 공개 스위치 (SQL 46): 공개해야 학생에게 점수가 보여요 (공개 전엔 '채점 결과를 정리하고 있어요')
export async function setExamPublish(fd: FormData) {
  if (!(await isAdmin())) return;
  const examId = clean(fd.get("exam_id"));
  const on = clean(fd.get("on")) === "1";
  if (!(await listExams()).some((e) => e.exam_id === examId)) {
    // 공개 스위치 전에 받은 회차: 받은 성적에서 회차 정보를 가져와 만들어요
    const r = (await listExamResults()).find((x) => x.exam_id === examId);
    if (!r) return;
    await upsertExamInfo({ exam_id: examId, title: r.exam_title, exam_date: r.exam_date, session: r.session });
  }
  await setExamPublished(examId, on);
  revalidatePath("/admin/scores");
  revalidatePath("/class/scores");
}

// [다시 판정]: '확인 필요' 결과만 지금 개인번호로 다시 맞춰 봐요 (학생이 나중에 번호를 받았을 때). 선생님 연결은 건드리지 않아요.
export async function rejudgeExamReview(fd: FormData) {
  if (!(await isAdmin())) return;
  const examId = clean(fd.get("exam_id"));
  const review = (await listExamResults()).filter((r) => r.match_status === "review" && (!examId || r.exam_id === examId));
  const namesByNo = await namesByStudentNo(review.flatMap((r) => (r.student_no ? [r.student_no] : [])));
  let matched = 0;
  for (const r of review) {
    const m = matchResult(r, namesByNo);
    if (m.status === "matched") {
      await updateExamResult(r.result_id, { linked_no: m.linked_no, match_status: "matched", match_note: null });
      matched++;
    } else if (m.note !== r.match_note) await updateExamResult(r.result_id, { linked_no: null, match_status: "review", match_note: m.note });
  }
  revalidatePath("/admin/scores");
  revalidatePath("/class/scores");
  redirect(`/admin/scores?${examId ? `e=${examId}&` : ""}rejudged=${matched}`);
}
