import type { DeviceRow } from "./devices";
import { recordingsDone, type RecAudio } from "./homeworkFormat";
import type { ClassFile } from "@/lib/classFiles";
import "server-only";
import { randomStudentNo, type MatchStatus } from "./mockScores";
import { forget, memo } from "./requestMemo";
import { isSpecialUpload } from "./uploadRules";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import type { TestDouble, TestKind, TestOverride } from "./tests";
import type { Notice } from "./notices";
import { thisMonthKST, roundOf, type BookId, type CourseId, type Kind, type Part, type Pickup, type Status, type TimeSlot, type Track, type DepositStatus } from "./config";

export type Application = {
  id: string;
  cohort: string;
  kind: Kind;
  course: CourseId;
  track: Track;
  continuing: boolean; // 격일반을 지난달에 이어 듣는 수강생 (LC만 새로 받음)
  slot: TimeSlot | null; // 수강 시간 (오전반/저녁반). 시간 추가 전 신청은 비어 있어요.
  pickup_date: string | null; // 불라방 현장(데스크) 수령 희망 날짜
  pickup_time: string | null; // 불라방 현장(데스크) 수령 희망 시간 (예: 14:00)
  books: BookId[];
  pickup: Pickup;
  name: string;
  phone: string | null;
  depositor: string;
  address: string | null;
  address_detail?: string | null; // 택배 상세주소 (SQL 41부터, 예전 신청은 비어 있어요 → lib/address.ts가 address에서 나눠요)
  amount: number;
  discount?: number; // 깎아 준 금액 (amount는 할인된 최종 금액, SQL 144)
  status: Status;
  pin_hash: string | null;
  created_at: string;
  paid_at?: string | null; // 납부 확인 시각 (LC 음원 기간 시작에 써요)
  cancelled_at?: string | null; // 취소된 시각
  cancel_reason?: "timeout" | "admin" | null; // timeout = 30분 안에 입금 미확인(자동), admin = 관리자 취소
  pending_from?: string | null; // 30분 입금 타이머 시작 (비어 있으면 신청 시각, 관리자가 되살리면 그 시각)
  books_adjusted?: boolean; // 관리자가 교재를 직접 고른 신청 (회차 재계산·반 변경에서 교재를 자동으로 바꾸지 않아요)
  audio_extended_until?: string | null; // 관리자가 음원 기간을 다시 열어준 마지막 날
  view_extended_until?: string | null; // 강의 열람 연장권: 이 날짜까지 강의를 볼 수 있어요 (SQL 140, 기수 마감일보다 늦을 때만 적용)
  account_id?: string | null; // 구글·카카오 로그인으로 묶인 학생 번호 (연결 전 신청은 비어 있어요, SQL 39)
  receipt_status?: ReceiptStatus | "retry" | null; // retry = 선생님이 수강증을 다시 올려 달라고 함 // 수강증 확인 (비어 있음 = 수강증 없이 받은 예전 신청)
  student_no?: string | null; // 개인번호 6자리 (모의고사 답안지 '수험번호' 칸, 같은 학생 = 같은 번호, SQL 43)
};

export type NewApplication = Omit<Application, "id" | "status" | "created_at">;

// 신청 조회에 쓰는 칸 (비밀번호 해시 pin_hash는 로그인 확인 때만 읽어요)
const APP_COLS = "id,cohort,kind,course,track,continuing,slot,pickup_date,pickup_time,books,pickup,name,phone,depositor,address,amount,status,created_at,paid_at,cancelled_at,cancel_reason,pending_from,books_adjusted,audio_extended_until,view_extended_until,account_id,receipt_status,address_detail,student_no,discount";

// ── 수강증 자동 확인 (SQL 40) ──
// auto = 수강증대로 자동 확인 · review = 선생님 확인 필요 · approved = 선생님이 확인함
export type ReceiptStatus = "auto" | "review" | "approved";
export type ReceiptCheck = {
  id: string;
  created_at: string;
  application_id: string | null;
  status: "read" | ReceiptStatus; // read = 읽기만 함(제출 전)
  outcome: "match" | "review" | "reject" | "skipped";
  cohorts: string[];
  classes: { cohort: string; course: CourseId; track: Track; slot: TimeSlot }[];
  kind: Kind | null;
  receipt_name: string | null;
  captured_at: string | null;
  image_hash: string | null;
  reading: Record<string, unknown>;
  reasons: string[];
  ocr_text: string | null;
  ocr_ms: number | null;
  image_path: string | null;
  image_bytes: number | null;
  image_deleted_at: string | null;
  decided_at: string | null;
};

export type Lecture = {
  id: string;
  cohort: string;
  course: CourseId;
  part: Part;
  slot: TimeSlot | null; // 오전반/저녁반 수업 링크 (구분 추가 전 강의는 비어 있어요)
  title: string;
  youtube_id: string;
  created_at: string;
  class_day?: string | null; // 수업 날짜 (SQL 53). 비어 있으면 올린 날(한국 날짜)로 봐요 → lib/access.ts lectureDay
};

export type TestResult = {
  id: string;
  app_id: string;
  cohort: string;
  day: string;
  kind: TestKind;
  test_no: number;
  questions: number;
  score: number;
  wrong: number[];
  late: boolean;
  submitted_at: string;
};

export type YbmOrder = {
  id: string;
  name: string;
  phone: string;
  address: string;
  address_detail?: string | null; // 상세주소 (SQL 41)
  depositor: string;
  amount: number;
  status: "pending" | "paid" | "shipped" | "cancelled";
  proof_path: string | null;
  paid_at: string | null;
  shipped_at: string | null;
  created_at: string;
  cancelled_at?: string | null;
  cancel_reason?: "timeout" | "admin" | null;
  pending_from?: string | null;
};

export type FaqItem = {
  id: string;
  category: string;
  question: string;
  answer: string;
  published: boolean;
  sort_order: number;
  created_at: string;
  locked?: boolean; // 화면용: 수강생 전용 답을 잠근 상태 (DB 칸 아님)
  audience?: FaqAudience; // public = 첫 화면·/faq에 누구나 · student = 로그인한 수강생에게 강의실 안에서만 (SQL 51)
};
export type FaqAudience = "public" | "student";
// 공개 화면에는 수업·운영 노하우가 드러나지 않게 '공개' 질문만 보여요
export const publicFaq = (items: FaqItem[]) => items.filter((f) => f.audience !== "student");
export const studentFaq = (items: FaqItem[]) => items.filter((f) => f.audience === "student");
// 공개 화면(첫 화면·/faq): 질문은 모두 보여주되, 수강생 전용 질문의 답은 서버에서 잠금 문구로 바꿔서 보내요(답 내용이 브라우저로 나가지 않아요).
// 수강생(unlocked)에게는 답을 그대로 보여줘요. (2026-11-29 Vella)
export const FAQ_LOCKED_ANSWER = "수강 신청 후 확인할 수 있어요 :)\n수강생은 로그인하면 답이 보여요.";
export const faqForViewer = (items: FaqItem[], unlocked: boolean): FaqItem[] =>
  items.map((f) => (f.audience === "student" && !unlocked ? { ...f, answer: FAQ_LOCKED_ANSWER, locked: true } : f));

export type StudentQuestion = {
  id: string;
  app_id: string | null;
  name: string;
  kind: "question" | "suggestion";
  content: string;
  checked: boolean;
  created_at: string;
};

export type LcAudio = {
  id: string;
  cohort: string;
  book: "lc1" | "lc2"; // LC 교재에 따라 음원이 달라요
  title: string;
  storage_path: string | null; // 예전 방식(보관함 파일). 새 음원은 비어 있어요.
  link_url?: string | null; // 구글 드라이브 공유 링크 (예전 방식 — 2026-12-16부터 새 음원은 보관함 파일)
  file_name?: string | null; // 올린 파일의 원래 이름 (확장자용, SQL 116)
  size_bytes: number;
  sort_order: number;
  created_at: string;
};

export type Mission = {
  app_id: string;
  prev_score: string | null;
  target_score: string | null;
  exam_month: string | null;
  affiliation: string | null;
  instagram: string | null;
  message: string | null;
  intro_at: string | null;
  cafe_at: string | null;
  blog_at: string | null;
  insta_at: string | null;
  chat_cohort?: string | null; // 단톡방에 들어간 달(기수) — 1월 수업부터 미션 (SQL 86)
  intro_cohort?: string | null; // 소개를 저장한 달(기수) — 1월 수업부터 매달 다시 (SQL 100)
  heard_from?: string | null; // 벨라토익을 어떻게 알고 왔는지 (', '로 이은 글, SQL 100)
  updated_at: string;
};

export type SpecialLecture = {
  id: string;
  event_date: string;
  title: string;
  starts_at: string;
  ends_at: string | null;
  youtube_id: string | null;
  registration_deadline: string | null; // 비어 있으면 특강 전날 17:00
  material_note: string | null; // 불라방 자료 위에 보여줄 안내 문구 (여러 줄)
  published?: boolean; // false = 자동으로 만든 초안 (공개 전에는 학생에게 안 보여요)
  deposit_required?: boolean | null; // 현장 신청 보증금 (비어 있음 = 날짜 규칙: 2026-11까지 보증금, 12월부터 없음) · SQL 52
  review_required?: boolean; // 수강생은 네이버 후기 캡처가 확인돼야 신청 (비수강생은 해당 없음)
  opens_at?: string | null; // 이 시각부터 신청을 받아요 (비어 있으면 공개하면 바로)
  replay_until?: string | null; // 다시 보기 마감일 (비어 있으면 실시간으로만, SQL 107)
  created_at: string;
};

export type SpecialRegistration = {
  id: string;
  special_lecture_id: string;
  application_id: string | null;
  mode: "onsite" | "online";
  name: string;
  deposit: DepositStatus | null; // 현장 신청 보증금 (불라방은 없음)
  deposit_paid_at: string | null;
  deposit_refunded_at?: string | null; // 수강 환불로 보증금을 돌려준 시각
  prospect_id?: string | null; // 비수강생 신청 (SQL 49, prospects)
  phone?: string | null; // 비수강생 휴대폰 (특강 당일 안내용)
  created_at: string;
};

export type SpecialMaterial = {
  id: string;
  special_lecture_id: string;
  file_name: string; // 자료 제목
  storage_path: string | null; // 예전 방식(보관함 파일). 새 자료는 비어 있어요.
  link_url?: string | null; // 구글 드라이브 공유 링크 (지금 방식)
  created_at: string;
};

// Supabase 연결 정보가 없으면(미리보기) 메모리에 임시 저장해요.
const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const sb: SupabaseClient | null =
  url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;

export const isPreview = !sb;

export type Stamp = { app_id: string; day: string };
export type Attendance = Stamp & { late?: boolean };
export type Homework = Stamp & { photo_path: string | null; created_at: string; photos?: string[]; reviewed_at?: string | null; stamp?: "good" | null; audios?: RecAudio[] | null; pending?: "audio" | "photo" | null }; // audios = 녹음 숙제 1번~4번 (SQL 111 · 114, audio_path·audio_secs·audio_at 칸은 안 써요) · pending = 녹음 숙제가 있는 날 아직 덜 낸 것(audio = 사진만 냄 · photo = 녹음만 냄) — 별은 둘 다 내야 // reviewed_at·stamp = 쌤이 사진을 본 시각 · '참 잘했어요' 도장 (SQL 61) // photos = 사이트로 낸 숙제 사진 경로 (SQL 55)

type Mem = {
  apps: Application[];
  lectures: Lecture[];
  settings: Record<string, string>;
  attendance: Attendance[];
  homework: Homework[];
  photos: Record<string, string>;
  specialLectures: SpecialLecture[];
  specialRegistrations: SpecialRegistration[];
  specialMaterials: SpecialMaterial[];
  missions: Mission[];
  audios: LcAudio[];
  files?: ClassFile[];
  cross?: CrossRow[];
  devices?: DeviceRow[];
  faq: FaqItem[];
  questions: StudentQuestion[];
  depositEvents: DepositEvent[];
  testResults: TestResult[];
  testOverrides: TestOverride[];
  testDoubles: TestDouble[];
  notices: Notice[];
  noticeReads: NoticeRead[];
  ybmOrders: YbmOrder[];
  loginLinks: LoginLink[];
  receiptChecks: ReceiptCheck[];
  studentNumbers?: string[];
  examResults?: ExamResultRow[];
  profiles?: StudentProfile[];
  exams?: ExamInfoRow[];
  prospects?: Prospect[];
  leadNotes?: LeadNote[];
};
const g = globalThis as unknown as { __vellaMem?: Mem };
const mem: Mem = (g.__vellaMem ??= { apps: [], lectures: [], settings: {}, attendance: [], homework: [], photos: {}, specialLectures: [], specialRegistrations: [], specialMaterials: [], missions: [], audios: [], faq: [], questions: [], depositEvents: [], testResults: [], testOverrides: [], testDoubles: [], notices: [], noticeReads: [], ybmOrders: [], loginLinks: [], receiptChecks: [] });
mem.specialLectures ??= [];
mem.specialRegistrations ??= [];
mem.specialMaterials ??= [];
mem.lectures ??= [];
mem.attendance ??= [];
mem.homework ??= [];
mem.photos ??= {};
mem.missions ??= [];
mem.audios ??= [];
mem.faq ??= [];
mem.questions ??= [];
mem.depositEvents ??= [];
mem.testResults ??= [];
mem.testOverrides ??= [];
mem.notices ??= [];
mem.noticeReads ??= [];
mem.ybmOrders ??= [];
mem.loginLinks ??= [];
mem.receiptChecks ??= [];
mem.studentNumbers ??= [];
mem.examResults ??= [];

// 그 달 날짜 범위: 1일 이상 ~ 다음 달 1일 미만 (11월처럼 30일까지인 달에 '-31'을 만들면 DB 오류가 나요)
export function monthRange(cohort: string) {
  const [y, m] = cohort.split("-").map(Number);
  const next = new Date(Date.UTC(y, m, 1));
  return { from: `${cohort}-01`, to: `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}-01` };
}

const isUuid = (id: string) => /^[0-9a-f-]{36}$/i.test(id);

// Supabase는 한 번에 최대 1,000줄만 돌려줘요. 학생이 수백 명이면 기록이 잘리지 않게 1,000줄씩 끝까지 읽어요.
// (make는 매번 새 쿼리를 만들어야 해요. 순서가 정해진 쿼리여야 페이지가 겹치지 않아요)
const PAGE = 1000;
type Res = PromiseLike<{ data: unknown; error: unknown }>;
async function allRows<T>(make: (from: number, to: number) => Res): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await make(from, from + PAGE - 1);
    if (error) throw error;
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < PAGE) return out;
  }
}
// id가 많으면 주소가 너무 길어져서 100개씩 나눠 읽어요.
async function inChunks<T>(ids: string[], run: (chunk: string[]) => Promise<T[]>): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < ids.length; i += 100) out.push(...(await run(ids.slice(i, i + 100))));
  return out;
}

// ── 신청 ───────────────────────────────────────
export async function createApplication(a: NewApplication): Promise<string> {
  forget("apps:");
  if (sb) {
    const { data, error } = await sb.from("applications").insert(a).select("id").single();
    if (error) throw error;
    return data.id as string;
  }
  const id = crypto.randomUUID();
  mem.apps.unshift({ ...a, id, status: "pending", created_at: new Date().toISOString() });
  return id;
}

export async function getApplication(id: string): Promise<Application | null> {
  if (!isUuid(id)) return null;
  if (sb) {
    const { data } = await sb.from("applications").select(APP_COLS).eq("id", id).maybeSingle();
    return (data as Application) ?? null;
  }
  return mem.apps.find((x) => x.id === id) ?? null;
}

// 한 요청 안에서 같은 id 묶음은 한 번만 읽어요 (강의실·레이아웃 공지·팝업이 함께 써요)
export function getApplications(ids: string[]): Promise<Application[]> {
  const ok = ids.filter(isUuid);
  return memo(`apps:ids:${[...ok].sort().join(",")}`, () => getApplicationsRaw(ok));
}
async function getApplicationsRaw(ok: string[]): Promise<Application[]> {
  if (ok.length === 0) return [];
  if (sb) {
    const db = sb;
    return inChunks(ok, async (chunk) => {
      const { data, error } = await db.from("applications").select(APP_COLS).in("id", chunk);
      if (error) throw error;
      return data as Application[];
    });
  }
  return mem.apps.filter((x) => ok.includes(x.id));
}

export async function findApplicationsByName(name: string): Promise<Application[]> {
  if (sb) {
    const { data, error } = await sb.from("applications").select("*").eq("name", name);
    if (error) throw error;
    return data as Application[];
  }
  return mem.apps.filter((x) => x.name === name);
}

export const listApplications = () => memo("apps:list", listApplicationsRaw);
async function listApplicationsRaw(): Promise<Application[]> {
  if (sb) {
    const db = sb;
    return allRows<Application>((from, to) => db.from("applications").select(APP_COLS).order("created_at", { ascending: false }).order("id").range(from, to));
  }
  return mem.apps;
}

// 한 기수 신청만 (전체를 읽지 않아요)
export const listCohortApplications = (cohort: string) => memo(`apps:cohort:${cohort}`, () => listCohortApplicationsRaw(cohort));
async function listCohortApplicationsRaw(cohort: string): Promise<Application[]> {
  if (sb) {
    const db = sb;
    return allRows<Application>((from, to) => db.from("applications").select(APP_COLS).eq("cohort", cohort).order("created_at", { ascending: false }).order("id").range(from, to));
  }
  return mem.apps.filter((a) => a.cohort === cohort);
}

type ApplicationPatch = Partial<Pick<Application, "status" | "pin_hash" | "course" | "track" | "continuing" | "slot" | "books" | "amount" | "cohort" | "audio_extended_until" | "view_extended_until" | "cancelled_at" | "cancel_reason" | "pending_from" | "books_adjusted" | "account_id" | "receipt_status" | "student_no" | "pickup_date" | "pickup_time">>;

export async function updateApplication(id: string, patch: ApplicationPatch) {
  await updateApplications([id], patch);
}

export async function deleteApplication(id: string) {
  forget("apps:");
  if (!isUuid(id)) return;
  if (sb) {
    const { error } = await sb.from("applications").delete().eq("id", id);
    if (error) throw error;
    return;
  }
  mem.apps = mem.apps.filter((x) => x.id !== id);
}

// ── 명단에서 체크한 여러 건 한 번에 ───────────────
export async function updateApplications(ids: string[], patch: ApplicationPatch) {
  forget("apps:");
  const ok = ids.filter(isUuid);
  if (ok.length === 0) return;
  if (sb) {
    const db = sb;
    await inChunks(ok, async (chunk) => {
      const { error } = await db.from("applications").update(patch).in("id", chunk);
      if (error) throw error;
      // 처음 납부 확인된 시각을 남겨요 (되돌렸다가 다시 확인해도 처음 시각 유지)
      if (patch.status === "paid") {
        const r = await db.from("applications").update({ paid_at: new Date().toISOString() }).in("id", chunk).is("paid_at", null);
        if (r.error) throw r.error;
      }
      return [];
    });
    return;
  }
  for (const a of mem.apps) if (ok.includes(a.id)) {
    Object.assign(a, patch);
    if (patch.status === "paid" && !a.paid_at) a.paid_at = new Date().toISOString();
  }
}

export async function deleteApplications(ids: string[]) {
  forget("apps:");
  const ok = ids.filter(isUuid);
  if (ok.length === 0) return;
  if (sb) {
    const db = sb;
    await inChunks(ok, async (chunk) => {
      const { error } = await db.from("applications").delete().in("id", chunk);
      if (error) throw error;
      return [];
    });
    return;
  }
  mem.apps = mem.apps.filter((x) => !ok.includes(x.id));
  // DB처럼 입금 기록은 남기고 연결만 풀어요 (on delete set null)
  for (const e of mem.depositEvents) if (e.application_id && ok.includes(e.application_id)) e.application_id = null;
}

// ── 강의 ───────────────────────────────────────
// cohort: 한 기수 또는 여러 기수 (비우면 전체 = 관리자용)
export const listLectures = (cohort?: string | string[]) => {
  const list = cohort === undefined ? undefined : [...new Set(typeof cohort === "string" ? [cohort] : cohort)].sort();
  return memo(`lectures:${list ? list.join(",") : "*"}`, () => listLecturesRaw(list));
};
async function listLecturesRaw(cohorts?: string[]): Promise<Lecture[]> {
  if (cohorts && cohorts.length === 0) return [];
  if (sb) {
    let q = sb.from("lectures").select("id,cohort,course,part,slot,title,youtube_id,created_at,class_day").order("created_at", { ascending: true });
    if (cohorts) q = q.in("cohort", cohorts);
    const { data, error } = await q;
    if (error) throw error;
    return data as Lecture[];
  }
  return mem.lectures.filter((l) => !cohorts || cohorts.includes(l.cohort));
}

export async function getLecture(id: string): Promise<Lecture | null> {
  if (!isUuid(id)) return null;
  if (sb) {
    const { data } = await sb.from("lectures").select("*").eq("id", id).maybeSingle();
    return (data as Lecture) ?? null;
  }
  return mem.lectures.find((l) => l.id === id) ?? null;
}

// created_at을 주면 그 시각으로 (유튜브 자동 연결: 방송이 실제로 켜진 시각 → 라이브 버튼이 '가장 늦게 켠 방송'을 고르게)
export async function addLecture(l: Omit<Lecture, "id" | "created_at"> & { created_at?: string }) {
  forget("lectures:");
  if (sb) {
    const { error } = await sb.from("lectures").insert(l);
    if (error) throw error;
    return;
  }
  mem.lectures.push({ created_at: new Date().toISOString(), ...l, id: crypto.randomUUID() });
}

export async function updateLecture(id: string, patch: Omit<Lecture, "id" | "created_at">) {
  forget("lectures:");
  if (!isUuid(id)) return;
  if (sb) {
    const { error } = await sb.from("lectures").update(patch).eq("id", id);
    if (error) throw error;
    return;
  }
  const lecture = mem.lectures.find((l) => l.id === id);
  if (lecture) Object.assign(lecture, patch);
}

export async function deleteLecture(id: string) {
  forget("lectures:");
  if (sb) {
    const { error } = await sb.from("lectures").delete().eq("id", id);
    if (error) throw error;
    return;
  }
  mem.lectures = mem.lectures.filter((l) => l.id !== id);
}

// ── YBM 인강 교재 주문 ─────────────────────────
const YBM_BUCKET = "ybm-proofs";

export async function createYbmOrder(o: Pick<YbmOrder, "name" | "phone" | "address" | "address_detail" | "depositor" | "amount">, proof: { data: Buffer; type: string }): Promise<string> {
  const id = crypto.randomUUID();
  const path = `${id}.${proof.type === "image/png" ? "png" : proof.type === "image/webp" ? "webp" : "jpg"}`;
  if (sb) {
    const up = await sb.storage.from(YBM_BUCKET).upload(path, proof.data, { contentType: proof.type, upsert: false });
    if (up.error) throw up.error;
    const { error } = await sb.from("ybm_orders").insert({ ...o, id, proof_path: path });
    if (error) {
      await sb.storage.from(YBM_BUCKET).remove([path]);
      throw error;
    }
    return id;
  }
  mem.photos[path] = `data:${proof.type};base64,${proof.data.toString("base64")}`;
  mem.ybmOrders.push({ ...o, id, status: "pending", proof_path: path, paid_at: null, shipped_at: null, created_at: new Date().toISOString() });
  return id;
}

export async function listYbmOrders(): Promise<YbmOrder[]> {
  if (sb) {
    const db = sb;
    return allRows<YbmOrder>((from, to) => db.from("ybm_orders").select("*").order("created_at", { ascending: false }).order("id").range(from, to));
  }
  return [...mem.ybmOrders].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function getYbmOrder(id: string): Promise<YbmOrder | null> {
  if (!isUuid(id)) return null;
  if (sb) {
    const { data, error } = await sb.from("ybm_orders").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    return (data as YbmOrder) ?? null;
  }
  return mem.ybmOrders.find((o) => o.id === id) ?? null;
}

export async function updateYbmOrders(ids: string[], patch: Partial<Pick<YbmOrder, "status" | "paid_at" | "shipped_at" | "proof_path" | "cancelled_at" | "cancel_reason" | "pending_from">>) {
  const ok = ids.filter(isUuid);
  if (ok.length === 0) return;
  if (sb) {
    const db = sb;
    await inChunks(ok, async (chunk) => {
      const { error } = await db.from("ybm_orders").update(patch).in("id", chunk);
      if (error) throw error;
      return [];
    });
    return;
  }
  for (const o of mem.ybmOrders) if (ok.includes(o.id)) Object.assign(o, patch);
}

export async function ybmProofUrl(path: string): Promise<string | null> {
  if (sb) {
    const { data, error } = await sb.storage.from(YBM_BUCKET).createSignedUrl(path, 60 * 10);
    if (error) throw error;
    return data?.signedUrl ?? null;
  }
  return mem.photos[path] ?? null;
}

// 개인정보 보호: 발송 완료 후 30일이 지난 주문의 수강증 사진을 지워요.
export async function cleanupYbmProofs(days = 30) {
  const cutoff = new Date(Date.now() - days * 24 * 3600 * 1000).toISOString();
  const old = (await listYbmOrders()).filter((o) => o.status === "shipped" && o.proof_path && o.shipped_at && o.shipped_at < cutoff);
  if (old.length === 0) return;
  if (sb) await sb.storage.from(YBM_BUCKET).remove(old.map((o) => o.proof_path!));
  else for (const o of old) delete mem.photos[o.proof_path!];
  await updateYbmOrders(old.map((o) => o.id), { proof_path: null });
}

// 개인정보 보호: 발송 완료 후 3개월(90일)이 지난 주문은 이름·연락처·주소째로 지워요.
export async function cleanupYbmOrders(days = 90) {
  const cutoff = new Date(Date.now() - days * 24 * 3600 * 1000).toISOString();
  const old = (await listYbmOrders()).filter((o) => o.status === "shipped" && o.shipped_at && o.shipped_at < cutoff);
  if (old.length === 0) return;
  const photos = old.flatMap((o) => (o.proof_path ? [o.proof_path] : []));
  if (sb) {
    if (photos.length) await sb.storage.from(YBM_BUCKET).remove(photos);
    const { error } = await sb.from("ybm_orders").delete().in("id", old.map((o) => o.id));
    if (error) throw error;
    return;
  }
  for (const p of photos) delete mem.photos[p];
  mem.ybmOrders = mem.ybmOrders.filter((o) => !old.some((x) => x.id === o.id));
}

// ── 수강증 자동 확인 (SQL 40) ───────────────────
// 사진은 선생님 확인이 필요할 때만 줄여서 저장해요(receipts 비공개 보관함). 자동 확인된 수강증은 사진을 남기지 않아요.
const RECEIPT_BUCKET = "receipts";
type NewReceiptCheck = Pick<ReceiptCheck, "outcome" | "cohorts" | "classes" | "kind" | "receipt_name" | "captured_at" | "image_hash" | "reading" | "reasons" | "ocr_text" | "ocr_ms">;

export async function createReceiptCheck(c: NewReceiptCheck, image?: Buffer): Promise<string> {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const path = image ? `${now.slice(0, 7)}/${id}.jpg` : null;
  const row = { ...c, id, image_path: path, image_bytes: image ? image.length : null };
  if (sb) {
    if (image && path) {
      const up = await sb.storage.from(RECEIPT_BUCKET).upload(path, image, { contentType: "image/jpeg", upsert: false });
      if (up.error) throw up.error;
    }
    const { error } = await sb.from("receipt_checks").insert(row);
    if (error) {
      if (path) await sb.storage.from(RECEIPT_BUCKET).remove([path]);
      throw error;
    }
    return id;
  }
  if (image && path) mem.photos[path] = `data:image/jpeg;base64,${image.toString("base64")}`;
  mem.receiptChecks.push({ ...row, created_at: now, application_id: null, status: "read", image_deleted_at: null, decided_at: null });
  return id;
}

export async function getReceiptCheck(id: string): Promise<ReceiptCheck | null> {
  if (!isUuid(id)) return null;
  if (sb) {
    const { data, error } = await sb.from("receipt_checks").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    return (data as ReceiptCheck) ?? null;
  }
  return mem.receiptChecks.find((c) => c.id === id) ?? null;
}

type ReceiptPatch = Partial<Pick<ReceiptCheck, "application_id" | "status" | "reasons" | "ocr_text" | "image_path" | "image_deleted_at" | "decided_at">>;
export async function updateReceiptChecks(ids: string[], patch: ReceiptPatch) {
  const ok = ids.filter(isUuid);
  if (ok.length === 0) return;
  if (sb) {
    const db = sb;
    await inChunks(ok, async (chunk) => {
      const { error } = await db.from("receipt_checks").update(patch).in("id", chunk);
      if (error) throw error;
      return [];
    });
    return;
  }
  for (const c of mem.receiptChecks) if (ok.includes(c.id)) Object.assign(c, patch);
}

// 수강증 사진만 바로 지워요 (자동 확인된 수강증 · 기록과 읽은 값은 남아요)
export async function dropReceiptImage(id: string, path: string | null) {
  if (!path) return;
  if (sb) await sb.storage.from(RECEIPT_BUCKET).remove([path]);
  else delete mem.photos[path];
  await updateReceiptChecks([id], { image_path: null, image_deleted_at: new Date().toISOString() });
}

// 신청서에 연결된 수강증 기록 (관리 화면)
export async function receiptChecksFor(appIds: string[]): Promise<ReceiptCheck[]> {
  const ok = appIds.filter(isUuid);
  if (ok.length === 0) return [];
  if (sb) {
    const db = sb;
    return inChunks(ok, async (chunk) => {
      const { data, error } = await db.from("receipt_checks").select("*").in("application_id", chunk);
      if (error) throw error;
      return (data ?? []) as ReceiptCheck[];
    });
  }
  return mem.receiptChecks.filter((c) => c.application_id && ok.includes(c.application_id));
}

// 확인이 필요한 수강증 (최신순)
export async function listReceiptChecks(status: ReceiptCheck["status"]): Promise<ReceiptCheck[]> {
  if (sb) {
    const db = sb;
    return allRows<ReceiptCheck>((from, to) => db.from("receipt_checks").select("*").eq("status", status).order("created_at", { ascending: false }).order("id").range(from, to));
  }
  return mem.receiptChecks.filter((c) => c.status === status).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

// 같은 사진(지문)이나 같은 초에 캡처한 수강증으로 낸 다른 신청 찾기
export async function findReceiptTwins(hash: string | null, capturedAt: string | null): Promise<ReceiptCheck[]> {
  const out: ReceiptCheck[] = [];
  for (const [col, value] of [["image_hash", hash], ["captured_at", capturedAt]] as const) {
    if (!value) continue;
    if (sb) {
      const { data, error } = await sb.from("receipt_checks").select("*").eq(col, value).not("application_id", "is", null).limit(20);
      if (error) throw error;
      out.push(...((data ?? []) as ReceiptCheck[]));
    } else out.push(...mem.receiptChecks.filter((c) => c[col] === value && c.application_id));
  }
  return [...new Map(out.map((c) => [c.id, c])).values()];
}

// 보관 중인 수강증 사진 내려받기 (서버 안에서만: 관리 '수강증 속도 시험')
export async function receiptImageBytes(path: string): Promise<Buffer | null> {
  if (sb) {
    const { data, error } = await sb.storage.from(RECEIPT_BUCKET).download(path);
    if (error || !data) return null;
    return Buffer.from(await data.arrayBuffer());
  }
  const url = mem.photos[path];
  return url ? Buffer.from(url.split(",")[1] ?? "", "base64") : null;
}

export async function receiptImageUrl(path: string): Promise<string | null> {
  if (sb) {
    const { data, error } = await sb.storage.from(RECEIPT_BUCKET).createSignedUrl(path, 60 * 10);
    if (error) throw error;
    return data?.signedUrl ?? null;
  }
  return mem.photos[path] ?? null;
}

// 지금 보관 중인 수강증 사진 수·용량 (관리 화면 용량 표시)
export async function receiptImageUsage(): Promise<{ images: number; bytes: number }> {
  if (sb) {
    const db = sb;
    const rows = await allRows<{ image_bytes: number | null }>((from, to) => db.from("receipt_checks").select("image_bytes").not("image_path", "is", null).order("id").range(from, to));
    return { images: rows.length, bytes: rows.reduce((s, r) => s + (r.image_bytes ?? 0), 0) };
  }
  const rows = mem.receiptChecks.filter((c) => c.image_path);
  return { images: rows.length, bytes: rows.reduce((s, r) => s + (r.image_bytes ?? 0), 0) };
}

// 자동 정리 (관리 화면을 열 때): ① 제출하지 않은 기록은 3일 뒤 기록째 삭제 ② 확인이 끝난 수강증은 7일 뒤 사진·원문만 삭제
// ③ 신청이 지워져 연결이 풀린 기록은 7일 뒤 삭제. 읽은 값·까닭은 남겨요(같은 수강증 다시 쓰기 확인용).
export async function purgeReceipts(nowMs = Date.now(), keepDays = 7) {
  const day = 24 * 3600 * 1000;
  const unsentBefore = new Date(nowMs - 3 * day).toISOString(); // 제출 못 한 수강증은 3일 보관 (관리 '수강증 읽기 기록'에서 확인, 2026-12-01)
  const decidedBefore = new Date(nowMs - keepDays * day).toISOString();
  let rows: ReceiptCheck[];
  if (sb) {
    const db = sb;
    rows = await allRows<ReceiptCheck>((from, to) => db.from("receipt_checks").select("id,status,application_id,created_at,decided_at,image_path,ocr_text").or("image_path.not.is.null,ocr_text.not.is.null,application_id.is.null").order("id").range(from, to));
  } else rows = [...mem.receiptChecks];
  const drop = rows.filter((c) => (c.status === "read" && c.created_at < unsentBefore) || (c.status !== "read" && !c.application_id && c.created_at < decidedBefore));
  const strip = rows.filter((c) => !drop.includes(c) && (c.status === "approved" || c.status === "auto") && (c.image_path || c.ocr_text) && (c.decided_at ?? c.created_at) < decidedBefore);
  const paths = [...drop, ...strip].flatMap((c) => (c.image_path ? [c.image_path] : []));
  if (paths.length) {
    if (sb) await sb.storage.from(RECEIPT_BUCKET).remove(paths);
    else for (const p of paths) delete mem.photos[p];
  }
  if (drop.length) {
    if (sb) {
      const db = sb;
      await inChunks(drop.map((c) => c.id), async (chunk) => {
        const { error } = await db.from("receipt_checks").delete().in("id", chunk);
        if (error) throw error;
        return [];
      });
    } else mem.receiptChecks = mem.receiptChecks.filter((c) => !drop.includes(c));
  }
  if (strip.length) await updateReceiptChecks(strip.map((c) => c.id), { image_path: null, ocr_text: null, image_deleted_at: new Date(nowMs).toISOString() });
  return { dropped: drop.length, stripped: strip.length };
}

// ── 공지 ───────────────────────────────────────
export type NoticeRead ={ notice_id: string; app_id: string; read_at?: string; cohort?: string | null };
export type NoticeFields = Omit<Notice, "id" | "created_at">;

export const listNotices = () => memo("notices", listNoticesRaw);
async function listNoticesRaw(): Promise<Notice[]> {
  if (sb) {
    const { data, error } = await sb.from("site_notices").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    return data as Notice[];
  }
  return [...mem.notices].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

// 학생 화면용: 시작했고 아직 안 끝난 공지만 (매달 반복 공지는 항상)
export const listCurrentNotices = (today: string) => memo(`notices:current:${today}`, async (): Promise<Notice[]> => {
  if (sb) {
    const { data, error } = await sb.from("site_notices").select("*").lte("starts_on", today).or(`repeat_monthly.eq.true,ends_on.gte.${today}`).order("created_at", { ascending: false });
    if (error) throw error;
    return data as Notice[];
  }
  return (await listNoticesRaw()).filter((n) => n.starts_on <= today && (n.repeat_monthly || n.ends_on >= today));
});

export async function createNotice(n: NoticeFields) {
  forget("notices");
  if (sb) {
    const { error } = await sb.from("site_notices").insert(n);
    if (error) throw error;
    return;
  }
  mem.notices.push({ ...n, id: crypto.randomUUID(), created_at: new Date().toISOString() });
}

export async function updateNotice(id: string, n: Partial<NoticeFields>) {
  forget("notices");
  if (!isUuid(id)) return;
  if (sb) {
    const { error } = await sb.from("site_notices").update(n).eq("id", id);
    if (error) throw error;
    return;
  }
  const x = mem.notices.find((m) => m.id === id);
  if (x) Object.assign(x, n);
}

export async function deleteNotice(id: string) {
  forget("notices");
  if (!isUuid(id)) return;
  if (sb) {
    const { error } = await sb.from("site_notices").delete().eq("id", id);
    if (error) throw error;
    return;
  }
  mem.notices = mem.notices.filter((n) => n.id !== id);
  mem.noticeReads = mem.noticeReads.filter((r) => r.notice_id !== id);
}

export async function listNoticeReads(filter: { appIds?: string[] } = {}): Promise<NoticeRead[]> {
  const ids = filter.appIds?.filter(isUuid);
  if (ids && ids.length === 0) return [];
  if (sb) {
    const db = sb;
    const run = (chunk?: string[]) => allRows<NoticeRead>((from, to) => {
      let q = db.from("site_notice_reads").select("notice_id,app_id,cohort").order("notice_id").order("app_id");
      if (chunk) q = q.in("app_id", chunk);
      return q.range(from, to);
    });
    return ids ? inChunks(ids, run) : run();
  }
  return mem.noticeReads.filter((r) => !ids || ids.includes(r.app_id));
}

// [확인했어요] 기록. 기수도 함께 남겨서 매달 반복 공지는 기수마다 다시 떠요.
export async function markNoticeRead(noticeId: string, apps: { id: string; cohort: string }[]) {
  const ok = apps.filter((a) => isUuid(a.id));
  if (!isUuid(noticeId) || ok.length === 0) return;
  const rows = ok.map((a) => ({ notice_id: noticeId, app_id: a.id, cohort: a.cohort, read_at: new Date().toISOString() }));
  if (sb) {
    const { error } = await sb.from("site_notice_reads").upsert(rows, { onConflict: "notice_id,app_id" });
    if (error) throw error;
    return;
  }
  for (const r of rows) {
    const old = mem.noticeReads.find((x) => x.notice_id === r.notice_id && x.app_id === r.app_id);
    if (old) Object.assign(old, r);
    else mem.noticeReads.push(r);
  }
}

// ── 문풀반 데일리 테스트 ───────────────────────
export async function listTestOverrides(cohort: string): Promise<TestOverride[]> {
  const { from, to } = monthRange(cohort); // 말일(30·31일)을 직접 만들지 않아요
  if (sb) {
    const { data, error } = await sb.from("test_overrides").select("*").gte("day", from).lt("day", to);
    if (error) throw error;
    return data as TestOverride[];
  }
  return mem.testOverrides.filter((o) => o.day.startsWith(cohort));
}

// 두 개 보는 날 (그날 그 종류 테스트 2개, 이후 번호가 밀려요)
export async function listTestDoubles(cohort: string): Promise<TestDouble[]> {
  const { from, to } = monthRange(cohort); // 말일(30·31일)을 직접 만들지 않아요
  if (sb) {
    const { data, error } = await sb.from("test_doubles").select("day,kind").gte("day", from).lt("day", to);
    if (error) throw error;
    return data as TestDouble[];
  }
  return mem.testDoubles.filter((o) => o.day.startsWith(cohort));
}

export async function setTestDouble(d: TestDouble, on: boolean) {
  if (sb) {
    const { error } = on
      ? await sb.from("test_doubles").upsert(d, { onConflict: "day,kind" })
      : await sb.from("test_doubles").delete().eq("day", d.day).eq("kind", d.kind);
    if (error) throw error;
    return;
  }
  mem.testDoubles = mem.testDoubles.filter((x) => !(x.day === d.day && x.kind === d.kind));
  if (on) mem.testDoubles.push(d);
}

export async function saveTestOverride(o: TestOverride) {
  if (sb) {
    const { error } = await sb.from("test_overrides").upsert(o, { onConflict: "day,kind" });
    if (error) throw error;
    return;
  }
  mem.testOverrides = [...mem.testOverrides.filter((x) => !(x.day === o.day && x.kind === o.kind)), o];
}

export async function deleteTestOverride(day: string, kind: TestKind) {
  if (sb) {
    const { error } = await sb.from("test_overrides").delete().eq("day", day).eq("kind", kind);
    if (error) throw error;
    return;
  }
  mem.testOverrides = mem.testOverrides.filter((x) => !(x.day === day && x.kind === kind));
}

export async function listTestResults(filter: { cohort?: string; day?: string; appIds?: string[] }): Promise<TestResult[]> {
  const ids = filter.appIds?.filter(isUuid);
  if (ids && ids.length === 0) return [];
  if (sb) {
    const db = sb;
    const run = (chunk?: string[]) => allRows<TestResult>((from, to) => {
      let q = db.from("test_results").select("*").order("day").order("kind").order("id");
      if (filter.cohort) q = q.eq("cohort", filter.cohort);
      if (filter.day) q = q.eq("day", filter.day);
      if (chunk) q = q.in("app_id", chunk);
      return q.range(from, to);
    });
    return ids ? inChunks(ids, run) : run();
  }
  return mem.testResults.filter((r) => (!filter.cohort || r.cohort === filter.cohort) && (!filter.day || r.day === filter.day) && (!ids || ids.includes(r.app_id)));
}

export async function saveTestResult(r: Omit<TestResult, "id" | "submitted_at">) {
  const row = { ...r, submitted_at: new Date().toISOString() };
  if (sb) {
    const { error } = await sb.from("test_results").upsert(row, { onConflict: "app_id,day,kind,test_no" });
    if (error) throw error;
    return;
  }
  const old = mem.testResults.find((x) => x.app_id === r.app_id && x.day === r.day && x.kind === r.kind && x.test_no === r.test_no);
  if (old) Object.assign(old, row);
  else mem.testResults.push({ ...row, id: crypto.randomUUID() });
}

// ── 자주 묻는 질문 · 질문함 ─────────────────────────
export async function listFaq(): Promise<FaqItem[]> {
  if (sb) {
    const { data, error } = await sb.from("faq_items").select("*").order("sort_order").order("created_at");
    if (error) throw error;
    return data as FaqItem[];
  }
  return [...mem.faq].sort((a, b) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at));
}

export async function getFaq(id: string): Promise<FaqItem | null> {
  if (!isUuid(id)) return null;
  if (sb) {
    const { data, error } = await sb.from("faq_items").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    return (data as FaqItem) ?? null;
  }
  return mem.faq.find((f) => f.id === id) ?? null;
}

export async function createFaq(item: Pick<FaqItem, "category" | "question" | "answer" | "published" | "sort_order" | "audience">) {
  if (sb) {
    const { error } = await sb.from("faq_items").insert(item);
    if (error) throw error;
    return;
  }
  mem.faq.push({ ...item, id: crypto.randomUUID(), created_at: new Date().toISOString() });
}

export async function updateFaq(id: string, patch: Partial<Pick<FaqItem, "category" | "question" | "answer" | "published" | "sort_order" | "audience">>) {
  if (!isUuid(id)) return;
  if (sb) {
    const { error } = await sb.from("faq_items").update(patch).eq("id", id);
    if (error) throw error;
    return;
  }
  const item = mem.faq.find((f) => f.id === id);
  if (item) Object.assign(item, patch);
}

export async function deleteFaq(id: string) {
  if (!isUuid(id)) return;
  if (sb) {
    const { error } = await sb.from("faq_items").delete().eq("id", id);
    if (error) throw error;
    return;
  }
  mem.faq = mem.faq.filter((f) => f.id !== id);
}

export async function listQuestions(): Promise<StudentQuestion[]> {
  if (sb) {
    const { data, error } = await sb.from("student_questions").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    return data as StudentQuestion[];
  }
  return [...mem.questions].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function createQuestion(q: Pick<StudentQuestion, "app_id" | "name" | "kind" | "content">) {
  if (sb) {
    const { error } = await sb.from("student_questions").insert(q);
    if (error) throw error;
    return;
  }
  mem.questions.push({ ...q, id: crypto.randomUUID(), checked: false, created_at: new Date().toISOString() });
}

export async function updateQuestion(id: string, patch: Partial<Pick<StudentQuestion, "checked">>) {
  if (!isUuid(id)) return;
  if (sb) {
    const { error } = await sb.from("student_questions").update(patch).eq("id", id);
    if (error) throw error;
    return;
  }
  const q = mem.questions.find((x) => x.id === id);
  if (q) Object.assign(q, patch);
}

export async function getQuestion(id: string): Promise<StudentQuestion | null> {
  if (!isUuid(id)) return null;
  if (sb) {
    const { data, error } = await sb.from("student_questions").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    return (data as StudentQuestion) ?? null;
  }
  return mem.questions.find((x) => x.id === id) ?? null;
}

// ── LC 음원 zip (파일은 비공개 보관함에 브라우저에서 바로 올려요) ──────
export const AUDIO_BUCKET = "lc-audio";
const sortAudios = (list: LcAudio[]) => [...list].sort((a, b) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at));

export async function listAudios(cohort?: string): Promise<LcAudio[]> {
  if (sb) {
    let query = sb.from("lc_audios").select("*").order("sort_order").order("created_at");
    if (cohort) query = query.eq("cohort", cohort);
    const { data, error } = await query;
    if (error) throw error;
    return data as LcAudio[];
  }
  return sortAudios(mem.audios.filter((a) => !cohort || a.cohort === cohort));
}

export async function getAudio(id: string): Promise<LcAudio | null> {
  if (!isUuid(id)) return null;
  if (sb) {
    const { data, error } = await sb.from("lc_audios").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    return (data as LcAudio) ?? null;
  }
  return mem.audios.find((a) => a.id === id) ?? null;
}

// 음원 링크 추가 (제목 + 구글 드라이브 공유 링크)
export async function createAudioLink(audio: Pick<LcAudio, "cohort" | "book" | "title" | "sort_order"> & { link_url: string }) {
  if (sb) {
    const { error } = await sb.from("lc_audios").insert({ ...audio, storage_path: null, size_bytes: 0 });
    if (error) throw error;
    return;
  }
  mem.audios.push({ ...audio, storage_path: null, size_bytes: 0, id: crypto.randomUUID(), created_at: new Date().toISOString() });
}

export async function setAudioOrder(id: string, sort_order: number) {
  if (!isUuid(id)) return;
  if (sb) {
    const { error } = await sb.from("lc_audios").update({ sort_order }).eq("id", id);
    if (error) throw error;
    return;
  }
  const audio = mem.audios.find((a) => a.id === id);
  if (audio) audio.sort_order = sort_order;
}

// 음원 기록을 지워요. 예전 방식 음원은 보관함 파일도 함께 지워요.
export async function deleteAudios(list: LcAudio[]) {
  if (list.length === 0) return;
  const ids = list.map((a) => a.id);
  if (sb) {
    // 다른 달이 함께 쓰는 파일(자동 이어짐)은 남기고 목록만 지워요
    const shared = new Set((await listAudios()).filter((a) => !ids.includes(a.id)).map((a) => a.storage_path));
    const paths = [...new Set(list.flatMap((a) => (a.storage_path && !shared.has(a.storage_path) ? [a.storage_path] : [])))];
    if (paths.length) {
      const { error: removeError } = await sb.storage.from(AUDIO_BUCKET).remove(paths);
      if (removeError) throw removeError;
    }
    const { error } = await sb.from("lc_audios").delete().in("id", ids);
    if (error) throw error;
    return;
  }
  mem.audios = mem.audios.filter((a) => !ids.includes(a.id));
}

// 짧게 만료되는 다운로드 주소 (링크 공유 방지)
export async function audioDownloadUrl(path: string, fileName: string): Promise<string | null> {
  if (!sb) return mem.photos[path] ? `/demo-file?p=${encodeURIComponent(path)}` : null;
  const { data, error } = await sb.storage.from(AUDIO_BUCKET).createSignedUrl(path, 60 * 5, { download: fileName }); // 5분짜리 주소 (남에게 줘도 곧 닫혀요)
  if (error) throw error;
  return data?.signedUrl ?? null;
}

// ── 직접 올리기 (SQL 116, 2026-12-16 Vella: 자료 · 음원을 드라이브 링크 대신 비공개 보관함에) ──
// 큰 파일은 서버를 거치지 않고(Vercel 한 번에 4MB 한도) 관리자 브라우저에서 보관함으로 바로: 올릴 수 있는 1회용 주소
export async function fileUploadUrl(path: string): Promise<string | null> {
  if (!sb) return null;
  const { data, error } = await sb.storage.from(AUDIO_BUCKET).createSignedUploadUrl(path);
  if (error) throw error;
  return data?.signedUrl ?? null;
}
// 올라간 파일의 크기 (없으면 0)
export async function storedFileSize(path: string): Promise<number> {
  if (!sb) return mem.photos[path] ? 1 : 0;
  const i = path.lastIndexOf("/");
  const { data } = await sb.storage.from(AUDIO_BUCKET).list(path.slice(0, i), { search: path.slice(i + 1), limit: 5 });
  const f = (data ?? []).find((x) => x.name === path.slice(i + 1));
  return Number((f?.metadata as { size?: number } | null)?.size ?? 0);
}
export async function removeStoredFiles(paths: string[]) {
  if (paths.length === 0) return;
  if (sb) { const { error } = await sb.storage.from(AUDIO_BUCKET).remove(paths); if (error) throw error; }
  else for (const p of paths) delete mem.photos[p];
}
export async function createAudioFile(audio: Pick<LcAudio, "cohort" | "book" | "title" | "sort_order" | "size_bytes"> & { storage_path: string; file_name: string }) {
  if (sb) { const { error } = await sb.from("lc_audios").insert({ ...audio, link_url: null }); if (error) throw error; return; }
  mem.audios.push({ ...audio, link_url: null, id: crypto.randomUUID(), created_at: new Date().toISOString() });
}
// 음원 목록을 다른 달로 이어 붙여요 (파일은 그대로 함께 써요)
export async function copyAudios(from: LcAudio[], cohort: string) {
  const rows = from.map(({ id: _id, created_at: _at, ...a }) => ({ ...a, cohort }));
  if (sb) { const { error } = await sb.from("lc_audios").insert(rows); if (error) throw error; return; }
  mem.audios.push(...rows.map((a) => ({ ...a, id: crypto.randomUUID(), created_at: new Date().toISOString() })));
}
// 보관함에 쓰는 용량 (자료 + 음원 기록 기준)
export async function uploadUsage(): Promise<{ files: number; bytes: number }> {
  const a = await listAudios(), f = await listClassFiles();
  const rows = [...new Map(a.filter((x) => x.storage_path).map((x) => [x.storage_path, x])).values(), ...f.filter((x) => x.storage_path)];
  return { files: rows.length, bytes: rows.reduce((n, x) => n + Number(x.size_bytes ?? 0), 0) };
}

// ── 첫 수업 미션 ─────────────────────────────────
export async function listMissions(appIds: string[]): Promise<Mission[]> {
  const ok = appIds.filter(isUuid);
  if (ok.length === 0) return [];
  if (sb) {
    const db = sb;
    return inChunks(ok, (chunk) => allRows<Mission>((from, to) => db.from("student_missions").select("*").in("app_id", chunk).order("app_id").range(from, to)));
  }
  return mem.missions.filter((m) => ok.includes(m.app_id));
}

export async function saveMission(mission: Omit<Mission, "updated_at">) {
  const row = { ...mission, updated_at: new Date().toISOString() };
  if (sb) {
    const { error } = await sb.from("student_missions").upsert(row, { onConflict: "app_id" });
    if (error) throw error;
    return;
  }
  mem.missions = [...mem.missions.filter((m) => m.app_id !== row.app_id), row];
}

// ── 특강 ────────────────────────────────────────
const SPECIAL_BUCKET = "special-lecture-materials";
type SpecialLectureFields = Pick<SpecialLecture, "event_date" | "title" | "starts_at" | "ends_at" | "registration_deadline"> & { material_note?: string | null; published?: boolean; deposit_required?: boolean | null; review_required?: boolean; opens_at?: string | null; replay_until?: string | null };

export const listSpecialLectures = () => memo("specials", listSpecialLecturesRaw);
async function listSpecialLecturesRaw(): Promise<SpecialLecture[]> {
  if (sb) {
    const { data, error } = await sb.from("special_lectures").select("*").order("event_date").order("starts_at");
    if (error) throw error;
    return data as SpecialLecture[];
  }
  return [...mem.specialLectures].sort((a, b) => a.event_date.localeCompare(b.event_date) || a.starts_at.localeCompare(b.starts_at));
}

export async function getSpecialLecture(id: string): Promise<SpecialLecture | null> {
  if (!isUuid(id)) return null;
  if (sb) {
    const { data, error } = await sb.from("special_lectures").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    return (data as SpecialLecture) ?? null;
  }
  return mem.specialLectures.find((event) => event.id === id) ?? null;
}

// ── 특강 네이버 후기 확인 기록 (SQL 52). 사진은 저장하지 않고 지문(image_hash)만 남겨요 ──
export type ReviewPass = { special_lecture_id: string; application_id: string; image_hash: string | null; via: "ocr" | "admin"; created_at?: string; image_path?: string | null };
const memPasses = (): ReviewPass[] => ((mem as unknown as { reviewPasses?: ReviewPass[] }).reviewPasses ??= []);
export async function reviewPassesFor(appIds: string[]): Promise<ReviewPass[]> {
  const ok = appIds.filter(isUuid);
  if (ok.length === 0) return [];
  if (sb) {
    const db = sb;
    return inChunks(ok, async (chunk) => {
      const { data, error } = await db.from("special_review_passes").select("*").in("application_id", chunk);
      if (error) throw error;
      return (data ?? []) as ReviewPass[];
    });
  }
  return memPasses().filter((p) => ok.includes(p.application_id));
}
export async function reviewPassesOfLecture(lectureId: string): Promise<ReviewPass[]> {
  if (sb) {
    const db = sb;
    return allRows<ReviewPass>((from, to) => db.from("special_review_passes").select("*").eq("special_lecture_id", lectureId).order("application_id").range(from, to));
  }
  return memPasses().filter((p) => p.special_lecture_id === lectureId);
}
// 같은 캡처(지문)를 이미 다른 신청이 썼는지
export async function reviewHashOwners(hash: string): Promise<string[]> {
  if (sb) {
    const { data, error } = await sb.from("special_review_passes").select("application_id").eq("image_hash", hash).limit(50);
    if (error) throw error;
    return (data ?? []).map((r) => r.application_id as string);
  }
  return memPasses().filter((p) => p.image_hash === hash).map((p) => p.application_id);
}
export async function saveReviewPass(p: ReviewPass) {
  if (sb) {
    const { error } = await sb.from("special_review_passes").upsert({ special_lecture_id: p.special_lecture_id, application_id: p.application_id, image_hash: p.image_hash, via: p.via, ...(p.image_path !== undefined ? { image_path: p.image_path } : {}) }, { onConflict: "special_lecture_id,application_id" });
    if (error) throw error;
    return;
  }
  const list = memPasses();
  const old = list.find((x) => x.special_lecture_id === p.special_lecture_id && x.application_id === p.application_id);
  if (old) Object.assign(old, p); else list.push({ ...p, created_at: new Date().toISOString() });
}

export async function createSpecialLecture(fields: SpecialLectureFields) {
  forget("specials");
  if (sb) {
    const { error } = await sb.from("special_lectures").insert(fields);
    if (error) throw error;
    return;
  }
  mem.specialLectures.push({ ...fields, material_note: fields.material_note ?? null, published: fields.published ?? true, id: crypto.randomUUID(), youtube_id: null, created_at: new Date().toISOString() });
}

export async function updateSpecialLecture(id: string, patch: Partial<SpecialLectureFields & Pick<SpecialLecture, "youtube_id">>) {
  forget("specials");
  if (!isUuid(id)) return;
  if (sb) {
    const { error } = await sb.from("special_lectures").update(patch).eq("id", id);
    if (error) throw error;
    return;
  }
  const event = mem.specialLectures.find((item) => item.id === id);
  if (event) Object.assign(event, patch);
}

// 특강을 지우면 신청 명단과 자료 파일도 함께 지워져요.
export async function deleteSpecialLecture(id: string) {
  forget("specials");
  if (!isUuid(id)) return;
  const stored = (await listSpecialMaterials(id)).flatMap((material) => (material.storage_path ? [material.storage_path] : []));
  await removeStoredFiles(stored.filter((x) => isSpecialUpload(x))).catch(() => {}); // 직접 올린 자료 파일도 함께 지워요
  const paths = stored.filter((x) => !isSpecialUpload(x));
  if (sb) {
    if (paths.length > 0) await sb.storage.from(SPECIAL_BUCKET).remove(paths);
    const { error } = await sb.from("special_lectures").delete().eq("id", id);
    if (error) throw error;
    return;
  }
  for (const path of paths) delete mem.photos[path];
  mem.specialLectures = mem.specialLectures.filter((event) => event.id !== id);
  mem.specialRegistrations = mem.specialRegistrations.filter((registration) => registration.special_lecture_id !== id);
  mem.specialMaterials = mem.specialMaterials.filter((material) => material.special_lecture_id !== id);
}

export async function listSpecialRegistrations(special_lecture_id?: string): Promise<SpecialRegistration[]> {
  if (sb) {
    const db = sb;
    return allRows<SpecialRegistration>((from, to) => {
      let query = db.from("special_lecture_registrations").select("*").order("created_at", { ascending: true }).order("id");
      if (special_lecture_id) query = query.eq("special_lecture_id", special_lecture_id);
      return query.range(from, to);
    });
  }
  return mem.specialRegistrations.filter((registration) => !special_lecture_id || registration.special_lecture_id === special_lecture_id);
}

// 강의실 로그인한 학생(수강 신청 id 목록)의 특강 신청
export async function getSpecialRegistrationsFor(application_ids: string[]): Promise<SpecialRegistration[]> {
  const ok = application_ids.filter(isUuid);
  if (ok.length === 0) return [];
  if (sb) {
    const db = sb;
    return inChunks(ok, (chunk) => allRows<SpecialRegistration>((from, to) => db.from("special_lecture_registrations").select("*").in("application_id", chunk).order("id").range(from, to)));
  }
  return mem.specialRegistrations.filter((registration) => registration.application_id && ok.includes(registration.application_id));
}

type SpecialRegistrationPatch = Partial<Pick<SpecialRegistration, "deposit" | "deposit_paid_at" | "deposit_refunded_at">>;

// 현장 신청 여러 건의 보증금·참석·환급 상태를 한 번에 바꿔요.
export async function updateOnsiteRegistrations(ids: string[], patch: SpecialRegistrationPatch) {
  const ok = ids.filter(isUuid);
  if (ok.length === 0) return;
  if (sb) {
    const db = sb;
    await inChunks(ok, async (chunk) => {
      const { error } = await db.from("special_lecture_registrations").update(patch).in("id", chunk).eq("mode", "onsite");
      if (error) throw error;
      return [];
    });
    return;
  }
  for (const r of mem.specialRegistrations) if (ok.includes(r.id) && r.mode === "onsite") Object.assign(r, patch);
}

// 신청 후 정해진 시간(분) 안에 입금이 없으면 자동 취소해요. (페이지를 열거나 입금 문자가 올 때마다 확인)
export async function expireSpecialDeposits(minutes: number) {
  const cutoff = new Date(Date.now() - minutes * 60 * 1000).toISOString();
  if (sb) {
    const { error } = await sb.from("special_lecture_registrations").update({ deposit: "cancelled" })
      .eq("mode", "onsite").eq("deposit", "pending").lt("created_at", cutoff);
    if (error) throw error;
    return;
  }
  for (const r of mem.specialRegistrations) if (r.mode === "onsite" && r.deposit === "pending" && r.created_at < cutoff) r.deposit = "cancelled";
}

// 입금을 기다리는 현장 신청 (입금 대기·확인 필요)
export async function listWaitingDeposits(): Promise<SpecialRegistration[]> {
  if (sb) {
    const { data, error } = await sb.from("special_lecture_registrations").select("*").eq("mode", "onsite").in("deposit", ["pending", "review"]);
    if (error) throw error;
    return data as SpecialRegistration[];
  }
  return mem.specialRegistrations.filter((r) => r.mode === "onsite" && (r.deposit === "pending" || r.deposit === "review"));
}

// ── 입금 문자 기록 (원문 없이 이름·금액·시각·결과만) ──
export type DepositEvent = {
  id: string;
  target: "special" | "book";
  name: string;
  amount: number;
  received_at: string;
  result: "matched" | "review" | "unmatched" | "resolved" | "dismissed" | "waiting"; // waiting = 신청서보다 먼저 온 교재비 입금
  registration_id: string | null; // 특강 보증금이면 특강 신청
  application_id: string | null; // 교재비면 수강 신청
  ybm_order_id?: string | null; // YBM 인강 교재 주문
};

export async function createDepositEvent(e: Pick<DepositEvent, "target" | "name" | "amount" | "result" | "registration_id" | "application_id" | "ybm_order_id">) {
  if (sb) {
    const { error } = await sb.from("deposit_events").insert(e);
    if (error) throw error;
    return;
  }
  mem.depositEvents.push({ ...e, id: crypto.randomUUID(), received_at: new Date().toISOString() });
}

export async function listDepositEvents(limit = 50): Promise<DepositEvent[]> {
  if (sb) {
    const { data, error } = await sb.from("deposit_events").select("*").order("received_at", { ascending: false }).limit(limit);
    if (error) throw error;
    return data as DepositEvent[];
  }
  return [...mem.depositEvents].sort((a, b) => b.received_at.localeCompare(a.received_at)).slice(0, limit);
}

// 쌤이 처리해야 하는 입금(확인 필요 · 학생 못 찾음)은 개수 제한 없이 모두: 입금이 몰려도 먼저 온 것이 화면에서 밀려나지 않게 (2026-12-31)
export async function listOpenDepositEvents(): Promise<DepositEvent[]> {
  if (sb) {
    const db = sb;
    return allRows<DepositEvent>((from, to) => db.from("deposit_events").select("*").in("result", ["review", "unmatched"]).order("received_at", { ascending: false }).order("id").range(from, to));
  }
  return mem.depositEvents.filter((e) => e.result === "review" || e.result === "unmatched").sort((a, b) => b.received_at.localeCompare(a.received_at));
}

// 신청서를 기다리는 입금 (최근 n일)
export async function listWaitingDepositEvents(days = 14): Promise<DepositEvent[]> {
  const since = new Date(Date.now() - days * 86400000).toISOString();
  if (sb) {
    const { data, error } = await sb.from("deposit_events").select("*").eq("result", "waiting").gte("received_at", since).order("received_at", { ascending: false });
    if (error) throw error;
    return data as DepositEvent[];
  }
  return mem.depositEvents.filter((e) => e.result === "waiting" && e.received_at >= since).sort((a, b) => b.received_at.localeCompare(a.received_at));
}

export async function updateDepositEvent(id: string, patch: Partial<Pick<DepositEvent, "result" | "registration_id" | "application_id" | "ybm_order_id">>) {
  if (!isUuid(id)) return;
  if (sb) {
    const { error } = await sb.from("deposit_events").update(patch).eq("id", id);
    if (error) throw error;
    return;
  }
  const e = mem.depositEvents.find((x) => x.id === id);
  if (e) Object.assign(e, patch);
}

export async function createSpecialRegistration(registration: Pick<SpecialRegistration, "special_lecture_id" | "application_id" | "mode" | "name" | "deposit"> & { prospect_id?: string | null; phone?: string | null }): Promise<string> {
  if (sb) {
    const { data, error } = await sb.from("special_lecture_registrations").insert(registration).select("id").single();
    if (error) throw error;
    return data.id as string;
  }
  const id = crypto.randomUUID();
  mem.specialRegistrations.push({ ...registration, id, deposit_paid_at: null, created_at: new Date().toISOString() });
  return id;
}

export async function deleteSpecialRegistration(id: string) {
  if (!isUuid(id)) return;
  if (sb) {
    const { error } = await sb.from("special_lecture_registrations").delete().eq("id", id);
    if (error) throw error;
    return;
  }
  mem.specialRegistrations = mem.specialRegistrations.filter((registration) => registration.id !== id);
}

export async function listSpecialMaterials(special_lecture_id: string): Promise<SpecialMaterial[]> {
  if (sb) {
    const { data, error } = await sb.from("special_lecture_materials").select("*").eq("special_lecture_id", special_lecture_id).order("created_at", { ascending: true });
    if (error) throw error;
    return data as SpecialMaterial[];
  }
  return mem.specialMaterials.filter((material) => material.special_lecture_id === special_lecture_id);
}

export async function getSpecialMaterial(id: string): Promise<SpecialMaterial | null> {
  if (!isUuid(id)) return null;
  if (sb) {
    const { data, error } = await sb.from("special_lecture_materials").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    return (data as SpecialMaterial) ?? null;
  }
  return mem.specialMaterials.find((material) => material.id === id) ?? null;
}

// 특강 자료 링크 추가 (제목 + 구글 드라이브 공유 링크)
export async function createSpecialMaterialLink(special_lecture_id: string, title: string, link_url: string) {
  const row = { special_lecture_id, file_name: title.slice(0, 200), storage_path: null, link_url };
  if (sb) {
    const { error } = await sb.from("special_lecture_materials").insert(row);
    if (error) throw error;
    return;
  }
  mem.specialMaterials.push({ ...row, id: crypto.randomUUID(), created_at: new Date().toISOString() });
}

// 특강 자료 파일 추가 (제목 + 비공개 보관함 lc-audio 경로 'special/특강id/…', 2026-12-17)
export async function createSpecialMaterialFile(special_lecture_id: string, title: string, storage_path: string) {
  const row = { special_lecture_id, file_name: title.slice(0, 200), storage_path, link_url: null };
  if (sb) {
    const { error } = await sb.from("special_lecture_materials").insert(row);
    if (error) throw error;
    return;
  }
  mem.specialMaterials.push({ ...row, id: crypto.randomUUID(), created_at: new Date().toISOString() });
}

export async function deleteSpecialMaterial(id: string) {
  const material = await getSpecialMaterial(id);
  if (!material) return;
  if (isSpecialUpload(material.storage_path)) await removeStoredFiles([material.storage_path!]).catch(() => {}); // 직접 올린 파일은 lc-audio 보관함에서
  if (sb) {
    if (material.storage_path && !isSpecialUpload(material.storage_path)) await sb.storage.from(SPECIAL_BUCKET).remove([material.storage_path]);
    const { error } = await sb.from("special_lecture_materials").delete().eq("id", id);
    if (error) throw error;
    return;
  }
  if (material.storage_path) delete mem.photos[material.storage_path];
  mem.specialMaterials = mem.specialMaterials.filter((item) => item.id !== id);
}

// 보관함 정리: 지운 특강(폴더 이름 = 특강 id)의 자료 파일을 보관함에서 지워요. 지운 파일 수를 돌려줘요.
// (특강 표에서 지운 뒤 남은 파일. 지금 있는 특강의 파일은 건드리지 않아요)
export async function cleanupOrphanSpecialFiles(): Promise<number> {
  if (!sb) {
    const live = new Set(mem.specialLectures.map((e) => e.id));
    const orphans = Object.keys(mem.photos).filter((p) => /^[0-9a-f-]{36}\//i.test(p) && !live.has(p.split("/")[0]) && !mem.specialMaterials.some((m) => m.storage_path === p));
    for (const p of orphans) delete mem.photos[p];
    return orphans.length;
  }
  const db = sb;
  const bucket = db.storage.from(SPECIAL_BUCKET);
  const listAll = async (prefix: string) => {
    const out: string[] = [];
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await bucket.list(prefix, { limit: 1000, offset });
      if (error) throw error;
      out.push(...(data ?? []).map((x) => x.name));
      if ((data ?? []).length < 1000) return out;
    }
  };
  const { data: events, error } = await db.from("special_lectures").select("id");
  if (error) throw error;
  const live = new Set((events ?? []).map((e) => e.id as string));
  const folders = (await listAll("")).filter((name) => isUuid(name) && !live.has(name));
  let removed = 0;
  for (const folder of folders) {
    const paths = (await listAll(folder)).map((name) => `${folder}/${name}`);
    for (let i = 0; i < paths.length; i += 100) {
      const { error: removeError } = await bucket.remove(paths.slice(i, i + 100));
      if (removeError) throw removeError;
    }
    removed += paths.length;
  }
  return removed;
}

export async function specialMaterialUrl(path: string, fileName: string): Promise<string | null> {
  if (sb) {
    const { data, error } = await sb.storage.from(SPECIAL_BUCKET).createSignedUrl(path, 60 * 10, { download: fileName });
    if (error) throw error;
    return data?.signedUrl ?? null;
  }
  return mem.photos[path] ?? null;
}

// ── 설정 ───────────────────────────────────────
// 설정은 한 요청에 한 번 전부 읽어 두고 꺼내 써요 (getSetting을 여러 번 불러도 DB는 한 번)
export function allSettings(): Promise<Record<string, string>> {
  return memo("settings", async () => {
    if (!sb) return { ...mem.settings };
    const db = sb;
    const rows = await allRows<{ key: string; value: string | null }>((from, to) => db.from("settings").select("key,value").order("key").range(from, to));
    return Object.fromEntries(rows.map((r) => [r.key, r.value ?? ""]));
  });
}

// 서버만 쓰는 비밀 값 (SQL 135 app_secrets · 유튜브 연결 정보 등). settings와 따로라 화면 설정과 함께 읽히지 않아요.
const memSecrets: Record<string, string> = {};
export async function getSecret(k: string): Promise<string> {
  if (!sb) return memSecrets[k] ?? "";
  const { data, error } = await sb.from("app_secrets").select("value").eq("key", k).maybeSingle();
  if (error) throw error;
  return (data?.value as string | undefined) ?? "";
}
export async function setSecret(k: string, v: string) {
  if (!sb) { memSecrets[k] = v; return; }
  const { error } = await sb.from("app_secrets").upsert({ key: k, value: v, updated_at: new Date().toISOString() });
  if (error) throw error;
}
// 없을 때만 넣기 (처음 한 번 만드는 열쇠가 두 서버에서 서로 덮어쓰지 않게)
export async function addSecretIfAbsent(k: string, v: string) {
  if (!sb) { memSecrets[k] ||= v; return; }
  await sb.from("app_secrets").upsert({ key: k, value: v, updated_at: new Date().toISOString() }, { onConflict: "key", ignoreDuplicates: true });
}

// ── 알림(웹 푸시 · SQL 136) ──
export type PushSub = { endpoint: string; p256dh: string; auth: string; student_no: string | null; is_admin: boolean; created_at?: string };
const memPush: PushSub[] = [];
export async function savePushSub(s: { endpoint: string; p256dh: string; auth: string; ua: string | null }, who: { student_no?: string; admin?: boolean }) {
  const role = who.admin ? { is_admin: true } : { student_no: who.student_no ?? null };
  if (!sb) { const i = memPush.findIndex((x) => x.endpoint === s.endpoint); const row = { student_no: null, is_admin: false, ...(i >= 0 ? memPush[i] : {}), ...s, ...role } as PushSub; if (i >= 0) memPush[i] = row; else memPush.push(row); return; }
  const { error } = await sb.from("push_subscriptions").upsert({ ...s, ...role }, { onConflict: "endpoint" });
  if (error) throw error;
}
export async function getPushSub(endpoint: string): Promise<PushSub | null> {
  if (!sb) return memPush.find((x) => x.endpoint === endpoint) ?? null;
  const { data } = await sb.from("push_subscriptions").select("endpoint,p256dh,auth,student_no,is_admin").eq("endpoint", endpoint).maybeSingle();
  return (data as PushSub | null) ?? null;
}
export async function deletePushSubs(endpoints: string[]) {
  if (endpoints.length === 0) return;
  if (!sb) { for (const e of endpoints) { const i = memPush.findIndex((x) => x.endpoint === e); if (i >= 0) memPush.splice(i, 1); } return; }
  await inChunks(endpoints, async (part) => { const { error } = await sb!.from("push_subscriptions").delete().in("endpoint", part); if (error) throw error; return []; });
}
// 모든 알림 기기 (학생 수백 명 × 기기 1~2대 · 1,000줄씩 끝까지)
export async function listPushSubs(): Promise<PushSub[]> {
  if (!sb) return [...memPush];
  const db = sb;
  return allRows<PushSub>((from, to) => db.from("push_subscriptions").select("endpoint,p256dh,auth,student_no,is_admin,created_at").order("created_at").range(from, to));
}
export async function touchPushSubs(endpoints: string[]) {
  if (!sb || endpoints.length === 0) return;
  await inChunks(endpoints, async (part) => { await sb!.from("push_subscriptions").update({ last_ok_at: new Date().toISOString() }).in("endpoint", part); return []; });
}
export type PushLog = { id: string; sent_at: string; kind: string; title: string; body: string; url: string | null; target: string; total: number; ok: number };
const memPushLog: PushLog[] = [];
export async function addPushLog(l: Omit<PushLog, "id" | "sent_at">) {
  if (!sb) { memPushLog.unshift({ ...l, id: crypto.randomUUID(), sent_at: new Date().toISOString() }); return; }
  await sb.from("push_log").insert(l);
}
export async function listPushLog(limit = 20): Promise<PushLog[]> {
  if (!sb) return memPushLog.slice(0, limit);
  const { data, error } = await sb.from("push_log").select("*").order("sent_at", { ascending: false }).limit(limit);
  if (error) throw error;
  return (data ?? []) as PushLog[];
}

// 확인 순번 잡기: 마지막 확인이 before보다 오래됐을 때만 지금 시각으로 바꾸고 true (여러 서버가 동시에 유튜브를 부르지 않게)
export async function claimSecretTick(k: string, beforeIso: string, nowIso: string): Promise<boolean> {
  if (!sb) { if ((memSecrets[k] ?? "") >= beforeIso) return false; memSecrets[k] = nowIso; return true; }
  const { data, error } = await sb.from("app_secrets").update({ value: nowIso, updated_at: nowIso }).eq("key", k).lt("value", beforeIso).select("key");
  if (error) throw error;
  if ((data ?? []).length > 0) return true;
  const { data: row } = await sb.from("app_secrets").select("key").eq("key", k).maybeSingle();
  if (row) return false;
  const ins = await sb.from("app_secrets").insert({ key: k, value: nowIso, updated_at: nowIso });
  return !ins.error;
}

export async function getSetting(k: string): Promise<string> {
  try {
    return (await allSettings())[k] ?? "";
  } catch {
    return ""; // 예전처럼 읽기에 실패하면 빈 값
  }
}

export async function setSetting(k: string, v: string) {
  forget("settings");
  if (sb) {
    const { error } = await sb.from("settings").upsert({ key: k, value: v });
    if (error) throw error;
    return;
  }
  mem.settings[k] = v;
}

// 현재 모집 기수: 관리 화면 기본 표시용. 관리 페이지에서 정한 값, 비우면 신청서 수강 월 규칙대로 자동.
// (새 신청은 학생이 신청서에서 고른 달로 저장돼요)
export async function currentCohort() {
  const set = await getSetting("current_cohort");
  if (set) {
    // 정해 둔 달의 수업이 모두 끝나면 저절로 다음 달로 넘어가요 (2026-12-30: 12월 종강 뒤에도 관리 화면이 12월로 남아 1월 입금 대기·첫날 교재 명단이 안 보였어요)
    try { return await (await import("./signupMonthsServer")).advanceRecruit(set); } catch { return set; }
  }
  try {
    const { autoRecruitCohort } = await import("./signupMonthsServer");
    return await autoRecruitCohort();
  } catch {
    return thisMonthKST();
  }
}

// 그 기수의 교재 회차. 관리 페이지에서 바꿨으면 그 값, 없으면 달마다 번갈아 자동 계산.
// 교재 회차는 완전 자동: 홀수달 1회차, 짝수달 2회차 (예전 round_<기수> 덮어쓰기 값은 보지 않아요)
export async function roundFor(cohort: string): Promise<1 | 2> {
  return roundOf(cohort);
}

// ── 출석·숙제 스티커 ─────────────────────────────
export async function addAttendance(app_id: string, day: string) {
  if (sb) {
    const { error } = await sb.from("attendance").upsert({ app_id, day }, { onConflict: "app_id,day", ignoreDuplicates: true });
    if (error) throw error;
    return;
  }
  if (!mem.attendance.some((x) => x.app_id === app_id && x.day === day)) mem.attendance.push({ app_id, day });
}

// createdAt을 주면 그 시각에 제출한 것으로 기록해요. (관리자가 지난 수업일에 붙여도 별이 보이게)
// 관리자 출결 수정: 출석(present) · 지각(late) · 결석(absent = 기록 지우기)
export async function setAttendanceState(app_id: string, day: string, state: "present" | "late" | "absent") {
  if (!isUuid(app_id) || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
  if (sb) {
    if (state === "absent") {
      const { error } = await sb.from("attendance").delete().eq("app_id", app_id).eq("day", day);
      if (error) throw error;
      return;
    }
    const { error } = await sb.from("attendance").upsert({ app_id, day, late: state === "late" }, { onConflict: "app_id,day" });
    if (error) throw error;
    return;
  }
  mem.attendance = mem.attendance.filter((x) => !(x.app_id === app_id && x.day === day));
  if (state !== "absent") mem.attendance.push({ app_id, day, late: state === "late" } as Attendance);
}

export async function addHomeworkSticker(app_id: string, day: string, createdAt?: string) {
  if (sb) {
    const row: Record<string, string | null> = { app_id, day, photo_path: null };
    if (createdAt) row.created_at = createdAt;
    const { error } = await sb.from("homework").upsert(row, { onConflict: "app_id,day", ignoreDuplicates: true });
    if (error) throw error;
    return;
  }
  if (!mem.homework.some((x) => x.app_id === app_id && x.day === day)) mem.homework.push({ app_id, day, photo_path: null, created_at: createdAt ?? new Date().toISOString() });
}

// 관리자가 붙이는 ⭐: 제출 시각을 그 수업일 낮 12시(한국)로 기록해서 언제 붙여도 별로 인정돼요.
export async function setHomeworkStar(app_id: string, day: string) {
  const created_at = new Date(`${day}T12:00:00+09:00`).toISOString();
  if (sb) {
    const { error } = await sb.from("homework").upsert({ app_id, day, created_at, pending: null }, { onConflict: "app_id,day" });
    if (error) throw error;
    return;
  }
  const old = mem.homework.find((x) => x.app_id === app_id && x.day === day);
  if (old) { old.created_at = created_at; old.pending = null; }
  else mem.homework.push({ app_id, day, photo_path: null, created_at });
}

export async function deleteHomeworkSticker(app_id: string, day: string) {
  if (sb) {
    const { data, error: selectError } = await sb.from("homework").select("photo_path, photos, audios").eq("app_id", app_id).eq("day", day).maybeSingle();
    if (selectError) throw selectError;
    const { error } = await sb.from("homework").delete().eq("app_id", app_id).eq("day", day);
    if (error) throw error;
    const paths = [data?.photo_path as string | null, ...((data?.audios as RecAudio[] | null) ?? []).map((x) => x.path), ...((data?.photos as string[] | null) ?? [])].filter((x): x is string => !!x);
    if (paths.length) {
      const { error: removeError } = await sb.storage.from(BUCKET).remove(paths);
      if (removeError) throw removeError;
    }
    return;
  }
  const row = mem.homework.find((x) => x.app_id === app_id && x.day === day);
  if (row?.photo_path) delete mem.photos[row.photo_path];
  for (const x of row?.audios ?? []) delete mem.photos[x.path];
  for (const k of row?.photos ?? []) delete mem.photos[k];
  mem.homework = mem.homework.filter((x) => !(x.app_id === app_id && x.day === day));
}

// 숙제는 다 낸 기록만 돌려줘요(= 별·제출로 세는 것). 녹음 숙제가 있는 날 사진·녹음 중 하나만 낸 기록(pending)은 withPending을 줄 때만 함께 — 학생 숙제 칸 · 쌤 사진 검사 · 녹음 듣기용.
export async function listStamps(appIds: string[], withPending = false): Promise<{ attendance: Attendance[]; homework: Homework[] }> {
  const ok = appIds.filter(isUuid);
  if (ok.length === 0) return { attendance: [], homework: [] };
  if (sb) {
    const db = sb;
    const [attendance, homework] = await Promise.all([
      inChunks(ok, (chunk) => allRows<Attendance>((from, to) => db.from("attendance").select("app_id, day, late").in("app_id", chunk).order("app_id").order("day").range(from, to))),
      inChunks(ok, (chunk) => allRows<Homework>((from, to) => db.from("homework").select("app_id, day, photo_path, created_at, photos, reviewed_at, stamp, audios, pending").in("app_id", chunk).order("app_id").order("day").range(from, to))),
    ]);
    return { attendance, homework: withPending ? homework : homework.filter((h) => !h.pending) };
  }
  return {
    attendance: mem.attendance.filter((x) => ok.includes(x.app_id)),
    homework: mem.homework.filter((x) => ok.includes(x.app_id) && (withPending || !x.pending)),
  };
}

// 출석 기록만 (숙제는 읽지 않아요). from을 주면 그날 이후만.
export async function listAttendance(appIds: string[], from?: string): Promise<Attendance[]> {
  const ok = appIds.filter(isUuid);
  if (ok.length === 0) return [];
  if (sb) {
    const db = sb;
    return inChunks(ok, (chunk) => allRows<Attendance>((f, t) => {
      let q = db.from("attendance").select("app_id, day").in("app_id", chunk);
      if (from) q = q.gte("day", from);
      return q.order("app_id").order("day").range(f, t);
    }));
  }
  return mem.attendance.filter((x) => ok.includes(x.app_id) && (!from || x.day >= from));
}

const BUCKET = "homework";

export async function photoUrl(path: string): Promise<string | null> {
  if (sb) {
    const { data } = await sb.storage.from(BUCKET).createSignedUrl(path, 60 * 60);
    return data?.signedUrl ?? null;
  }
  return mem.photos[path] ?? null;
}

// 사진 여러 장의 주소를 한 번에 (1시간 서명 주소). 지워진 사진은 빠져요.
export async function photoUrls(paths: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (paths.length === 0) return out;
  if (sb) {
    const { data } = await sb.storage.from(BUCKET).createSignedUrls(paths, 60 * 60);
    for (const d of data ?? []) if (d.signedUrl && d.path) out.set(d.path, d.signedUrl);
    return out;
  }
  for (const k of paths) if (mem.photos[k]) out.set(k, mem.photos[k]);
  return out;
}

// 숙제 사진 제출 (SQL 55): 사진을 보관함에 올리고 그날 숙제 기록에 경로를 적어요. 다시 내면 예전 사진은 지우고 바꿔요.
// 제출 시각: 이미 낸 기록이 있으면 그 시각을 그대로(별을 잃지 않게), 없으면 createdAt(기한 안 보정) 또는 지금.
// needAudio = 그날 녹음 숙제가 있는 학생(SQL 111): 녹음을 아직 안 냈으면 pending "audio"(별 없음), 녹음까지 냈으면 그때의 시각으로 별.
export async function saveHomeworkPhotos(app_id: string, cohort: string, day: string, images: Buffer[], createdAt?: string, needAudio = false) {
  const stamp = Date.now().toString(36);
  const paths = images.map((_, i) => `${cohort}/${app_id}/${day}-${stamp}-${i + 1}.jpg`);
  if (sb) {
    const { data: old } = await sb.from("homework").select("photo_path, photos, created_at, audios, pending").eq("app_id", app_id).eq("day", day).maybeSingle();
    for (let i = 0; i < images.length; i++) {
      const up = await sb.storage.from(BUCKET).upload(paths[i], images[i], { contentType: "image/jpeg", upsert: true });
      if (up.error) {
        await sb.storage.from(BUCKET).remove(paths.slice(0, i));
        throw up.error;
      }
    }
    const done = old && !old.pending; // 이미 다 낸 기록이면 처음 낸 시각을 그대로
    const row = { app_id, day, photos: paths, photo_path: null, reviewed_at: null, stamp: null, pending: needAudio && !recordingsDone(old?.audios as RecAudio[] | null) && !done ? "audio" : null, created_at: (done ? (old.created_at as string | undefined) : undefined) ?? createdAt ?? new Date().toISOString() };
    const { error } = await sb.from("homework").upsert(row, { onConflict: "app_id,day" });
    if (error) {
      await sb.storage.from(BUCKET).remove(paths);
      throw error;
    }
    const stale = [old?.photo_path as string | null, ...((old?.photos as string[] | null) ?? [])].filter((x): x is string => !!x);
    if (stale.length) await sb.storage.from(BUCKET).remove(stale);
    return;
  }
  const old = mem.homework.find((x) => x.app_id === app_id && x.day === day);
  for (const k of old?.photos ?? []) delete mem.photos[k];
  images.forEach((img, i) => { mem.photos[paths[i]] = `data:image/jpeg;base64,${img.toString("base64")}`; });
  if (old) { const done = !old.pending; old.photos = paths; old.reviewed_at = null; old.stamp = null; if (!done) { old.pending = needAudio && !recordingsDone(old.audios) ? "audio" : null; old.created_at = createdAt ?? new Date().toISOString(); } }
  else mem.homework.push({ app_id, day, photo_path: null, photos: paths, pending: needAudio ? "audio" : null, created_at: createdAt ?? new Date().toISOString() });
}

// ── 녹음 숙제 (SQL 111, 2026-12-16 Vella: 사이트에서 바로 녹음 · 3분 이상 · 다시 제출 가능 · 사진 + 녹음 둘 다 내야 별) ──
// 파일은 숙제 사진과 같은 비공개 보관함 '기수/신청id/날짜-rec-….확장자' → 달이 지나면 사진과 함께 지워져요(deletePhotosBefore).
export const audioPathOf = (cohort: string, app_id: string, day: string, n: number, ext: string) => `${cohort}/${app_id}/${day}-rec${n}-${Date.now().toString(36)}.${ext}`;
// 큰 녹음은 서버를 거치지 않고 보관함으로 바로 올려요 (Vercel 한 번에 4MB 한도): 올릴 수 있는 1회용 주소
export async function audioUploadUrl(path: string): Promise<string | null> {
  if (!sb) return null;
  const { data } = await sb.storage.from(BUCKET).createSignedUploadUrl(path);
  return data?.signedUrl ?? null;
}
// 바로 올린 녹음 파일의 크기 (없으면 0)
export async function audioFileSize(path: string): Promise<number> {
  if (!sb) return mem.photos[path] ? 1 : 0;
  const i = path.lastIndexOf("/");
  const { data } = await sb.storage.from(BUCKET).list(path.slice(0, i), { search: path.slice(i + 1), limit: 5 });
  const f = (data ?? []).find((x) => x.name === path.slice(i + 1));
  return Number((f?.metadata as { size?: number } | null)?.size ?? 0);
}
export async function removeAudioFile(path: string) {
  if (sb) await sb.storage.from(BUCKET).remove([path]);
  else delete mem.photos[path];
}
// n = 1~4번 녹음. file을 주면 여기서 올리고, 안 주면 이미 path에 올라가 있는 것으로 봐요. 같은 번호를 다시 내면 예전 녹음은 지워요.
// 별: 사진 + 녹음 4개가 모두 모인 순간의 시각(createdAt)으로. 녹음이 덜 모였으면 pending 'audio', 녹음은 다 냈는데 사진이 없으면 'photo'.
export async function saveHomeworkAudio(app_id: string, day: string, n: number, path: string, secs: number, file?: { data: Buffer; type: string }, createdAt?: string) {
  const now = new Date().toISOString();
  const merge = (list: RecAudio[] | null | undefined) => [...(list ?? []).filter((x) => x.n !== n), { n, path, secs, at: now }].sort((x, y) => x.n - y.n);
  if (sb) {
    const { data: old } = await sb.from("homework").select("photo_path, photos, created_at, audios, pending").eq("app_id", app_id).eq("day", day).maybeSingle();
    if (file) {
      const up = await sb.storage.from(BUCKET).upload(path, file.data, { contentType: file.type, upsert: true });
      if (up.error) throw up.error;
    }
    const before = (old?.audios as RecAudio[] | null) ?? [];
    const audios = merge(before);
    const hasPhotos = !!old?.photo_path || ((old?.photos as string[] | null) ?? []).length > 0;
    const done = old && !old.pending; // 이미 다 낸 기록(사진 + 녹음, 또는 쌤이 붙인 별)이면 처음 낸 시각을 그대로
    const row = { app_id, day, audios, pending: done ? null : !recordingsDone(audios) ? "audio" : hasPhotos ? null : "photo", created_at: (done ? (old.created_at as string | undefined) : undefined) ?? createdAt ?? now };
    const { error } = await sb.from("homework").upsert(row, { onConflict: "app_id,day" });
    if (error) {
      await sb.storage.from(BUCKET).remove([path]);
      throw error;
    }
    const stale = before.filter((x) => x.n === n && x.path !== path).map((x) => x.path);
    if (stale.length) await sb.storage.from(BUCKET).remove(stale);
    return;
  }
  if (file) mem.photos[path] = `data:${file.type};base64,${file.data.toString("base64")}`;
  const old = mem.homework.find((x) => x.app_id === app_id && x.day === day);
  if (old) {
    for (const x of old.audios ?? []) if (x.n === n && x.path !== path) delete mem.photos[x.path];
    const done = !old.pending;
    old.audios = merge(old.audios);
    if (!done) { old.pending = !recordingsDone(old.audios) ? "audio" : (old.photos?.length ?? 0) > 0 ? null : "photo"; old.created_at = createdAt ?? now; }
  } else mem.homework.push({ app_id, day, photo_path: null, photos: [], audios: merge([]), pending: "audio", created_at: createdAt ?? now });
}

// ── 쌤이 올리는 숙제 글 (기수 · 반 · 수업일마다 하나, SQL 55) ──
export type HomeworkPost = { cohort: string; course: "start" | "solve"; day: string; body: string; updated_at: string; photos?: string[] }; // photos = 숙제 글에 붙인 사진 경로 (SQL 56)
const memPosts = (): HomeworkPost[] => ((mem as unknown as { homeworkPosts?: HomeworkPost[] }).homeworkPosts ??= []);
export async function listHomeworkPosts(cohort: string): Promise<HomeworkPost[]> {
  if (sb) {
    const db = sb;
    return allRows<HomeworkPost>((from, to) => db.from("homework_posts").select("cohort, course, day, body, updated_at, photos").eq("cohort", cohort).order("day").range(from, to));
  }
  return memPosts().filter((x) => x.cohort === cohort);
}
// 문풀반 스터디 인증 (SQL 73 study_proofs): 학생 · 날짜마다 한 줄. 사진은 숙제 보관함의 '기수/study-신청id/…' (달이 지나면 숙제 사진과 함께 지워져요)
export type StudyProof = { id?: string; app_id: string; cohort: string; day: string; photos: string[]; stuck: string; share_ok: boolean; members?: string; scope?: string; self?: boolean; featured?: string[]; created_at?: string; updated_at?: string };
const memStudy = () => ((globalThis as { __vellaStudy?: StudyProof[] }).__vellaStudy ??= []);
export async function listMyStudyProofs(appIds: string[]): Promise<StudyProof[]> {
  if (appIds.length === 0) return [];
  if (sb) {
    const { data, error } = await sb.from("study_proofs").select("id, app_id, cohort, day, photos, stuck, members, scope, self, share_ok, featured, created_at, updated_at").in("app_id", appIds).order("day", { ascending: false });
    if (error) throw error;
    return (data ?? []) as StudyProof[];
  }
  return memStudy().filter((x) => appIds.includes(x.app_id)).sort((a, b) => b.day.localeCompare(a.day));
}
export async function listStudyProofs(cohort: string): Promise<StudyProof[]> {
  if (sb) {
    const db = sb;
    return allRows<StudyProof>((from, to) => db.from("study_proofs").select("id, app_id, cohort, day, photos, stuck, members, scope, self, share_ok, featured, created_at, updated_at").eq("cohort", cohort).order("day", { ascending: false }).order("created_at").range(from, to));
  }
  return memStudy().filter((x) => x.cohort === cohort).sort((a, b) => b.day.localeCompare(a.day));
}
// 사진을 올리고 기록을 저장해요. 사진 없이(images 빈 배열) 부르면 막힌 번호 · 공개 동의만 고쳐요. 다시 올리면 예전 사진은 지워요.
export async function saveStudyProof(p: { app_id: string; cohort: string; day: string; stuck: string; members: string; scope: string; self: boolean; share_ok: boolean }, images: Buffer[]) {
  const stamp = Date.now().toString(36);
  const paths = images.map((_, i) => `${p.cohort}/study-${p.app_id}/${p.day}-${stamp}-${i + 1}.jpg`);
  const now = new Date().toISOString();
  if (sb) {
    const { data: old } = await sb.from("study_proofs").select("photos, created_at").eq("app_id", p.app_id).eq("day", p.day).maybeSingle();
    for (let i = 0; i < images.length; i++) {
      const up = await sb.storage.from(BUCKET).upload(paths[i], images[i], { contentType: "image/jpeg", upsert: true });
      if (up.error) { await sb.storage.from(BUCKET).remove(paths.slice(0, i)); throw up.error; }
    }
    const keep = (old?.photos as string[] | null) ?? [];
    const row = { ...p, photos: paths.length ? paths : keep, created_at: (old?.created_at as string | undefined) ?? now, updated_at: now };
    const { error } = await sb.from("study_proofs").upsert(row, { onConflict: "app_id,day" });
    if (error) { if (paths.length) await sb.storage.from(BUCKET).remove(paths); throw error; }
    if (paths.length && keep.length) await sb.storage.from(BUCKET).remove(keep);
    // 사진을 바꿨으면 소개 화면에 올린 예전 사본도 내려요
    if (paths.length) {
      const { data: f } = await sb.from("study_proofs").select("featured").eq("app_id", p.app_id).eq("day", p.day).maybeSingle();
      const pub = (f?.featured as string[] | null) ?? [];
      if (pub.length) { await sb.storage.from(BUCKET).remove(pub); await sb.from("study_proofs").update({ featured: [] }).eq("app_id", p.app_id).eq("day", p.day); }
    }
    return;
  }
  const list = memStudy(), old = list.find((x) => x.app_id === p.app_id && x.day === p.day);
  if (paths.length) for (const k of old?.photos ?? []) delete mem.photos[k];
  images.forEach((img, i) => { mem.photos[paths[i]] = `data:image/jpeg;base64,${img.toString("base64")}`; });
  if (old) Object.assign(old, p, { photos: paths.length ? paths : old.photos, updated_at: now });
  else list.push({ ...p, photos: paths, created_at: now, updated_at: now });
}
// 소개 화면에 올리기 (SQL 74 study_proofs.featured): 쌤이 고른 사진만 (2026-12-04 Vella: 얼굴을 찍지 않아 학생 동의 칸은 없앴어요). 원본을 가로 900px로 줄여 'tour-study/…'에 따로 둬요
// (원본은 달이 지나면 지워지지만 이 사본은 남아요). 내리면 사본도 지워요.
export async function setStudyFeatured(proofId: string, path: string, on: boolean): Promise<boolean> {
  if (!sb || !isUuid(proofId)) return false;
  const { data: row } = await sb.from("study_proofs").select("photos, featured, share_ok").eq("id", proofId).maybeSingle();
  if (!row || !(row.photos as string[]).includes(path)) return false;
  const pub = `tour-study/${proofId}/${path.split("/").pop()}`;
  const cur = ((row.featured as string[] | null) ?? []).filter((x) => x !== pub);
  if (on) {
    const file = await sb.storage.from(BUCKET).download(path);
    if (file.error || !file.data) return false;
    const sharp = (await import("sharp")).default;
    const small = await sharp(Buffer.from(await file.data.arrayBuffer())).rotate().resize({ width: 900, height: 900, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 72 }).toBuffer();
    const up = await sb.storage.from(BUCKET).upload(pub, small, { contentType: "image/jpeg", upsert: true });
    if (up.error) return false;
    cur.push(pub);
  } else {
    await sb.storage.from(BUCKET).remove([pub]);
  }
  const { error } = await sb.from("study_proofs").update({ featured: cur }).eq("id", proofId);
  if (error) throw error;
  return true;
}
// 소개 화면에 보여줄 사진 주소 (최근 것부터 n장, 하루짜리 서명 주소)
export async function listFeaturedStudyPhotos(limit = 8): Promise<string[]> {
  if (!sb) return [];
  const { data, error } = await sb.from("study_proofs").select("featured, updated_at").neq("featured", "[]").order("updated_at", { ascending: false }).limit(30);
  if (error) throw error;
  const paths = (data ?? []).flatMap((x) => (x.featured as string[] | null) ?? []).slice(0, limit);
  if (paths.length === 0) return [];
  const { data: signed } = await sb.storage.from(BUCKET).createSignedUrls(paths, 60 * 60 * 26);
  return (signed ?? []).flatMap((d) => (d.signedUrl ? [d.signedUrl] : []));
}

export async function deleteStudyProof(appIds: string[], day: string) {
  if (sb) {
    const { data } = await sb.from("study_proofs").select("photos, featured").in("app_id", appIds).eq("day", day);
    const paths = (data ?? []).flatMap((x) => [...((x.photos as string[] | null) ?? []), ...((x.featured as string[] | null) ?? [])]);
    const { error } = await sb.from("study_proofs").delete().in("app_id", appIds).eq("day", day);
    if (error) throw error;
    if (paths.length) await sb.storage.from(BUCKET).remove(paths);
    return;
  }
  const list = memStudy();
  for (let i = list.length - 1; i >= 0; i--) if (appIds.includes(list[i].app_id) && list[i].day === day) { for (const k of list[i].photos) delete mem.photos[k]; list.splice(i, 1); }
}

// 풀이 듣고 싶은 문제 (SQL 68 homework_requests: 신청 · 반(글) · 숙제 글 날짜마다 한 줄, picks = { 항목 이름: [번호…] })
export type HomeworkRequest = { app_id: string; cohort: string; course: string; day: string; picks: Record<string, number[]>; updated_at?: string };
const memRequests = () => ((globalThis as { __vellaHwReq?: HomeworkRequest[] }).__vellaHwReq ??= []);
export async function listMyHomeworkRequests(appIds: string[]): Promise<HomeworkRequest[]> {
  if (appIds.length === 0) return [];
  if (sb) {
    const { data, error } = await sb.from("homework_requests").select("app_id, cohort, course, day, picks").in("app_id", appIds);
    if (error) throw error;
    return (data ?? []) as HomeworkRequest[];
  }
  return memRequests().filter((x) => appIds.includes(x.app_id));
}
export async function listHomeworkRequests(cohort: string, day: string): Promise<HomeworkRequest[]> {
  if (sb) {
    const db = sb;
    return allRows<HomeworkRequest>((from, to) => db.from("homework_requests").select("app_id, cohort, course, day, picks").eq("cohort", cohort).eq("day", day).order("app_id").range(from, to));
  }
  return memRequests().filter((x) => x.cohort === cohort && x.day === day);
}
export async function saveHomeworkRequest(r: HomeworkRequest) {
  const row = { ...r, updated_at: new Date().toISOString() };
  if (sb) {
    const { error } = await sb.from("homework_requests").upsert(row, { onConflict: "app_id,course,day" });
    if (error) throw error;
    return;
  }
  const list = memRequests(), i = list.findIndex((x) => x.app_id === r.app_id && x.course === r.course && x.day === r.day);
  if (i >= 0) list[i] = row; else list.push(row);
}

// 단어 테스트 답안 (SQL 67 voca_answers: 반 · 테스트 번호 · [단어, 뜻] 목록). 필요한 번호만 읽어요.
export type VocaKey = { test_no: number; items: [string, string, number?][] }; // 세 번째 값 = 표의 번호(이름 붙은 답안 표만 · 없으면 순서대로)
export async function listVocaKeys(course: string, nos: number[]): Promise<VocaKey[]> {
  if (!sb || nos.length === 0) return [];
  const { data, error } = await sb.from("voca_answers").select("test_no, items").eq("course", course).in("test_no", nos);
  if (error) throw error;
  return (data ?? []) as VocaKey[];
}
// 글을 비우면 그날 숙제 글이 없는 것으로 (빈 글로 저장)
export async function saveHomeworkPost(cohort: string, course: "start" | "solve", day: string, body: string) {
  const row = { cohort, course, day, body, updated_at: new Date().toISOString() };
  if (sb) {
    const { error } = await sb.from("homework_posts").upsert(row, { onConflict: "cohort,course,day" });
    if (error) throw error;
    return;
  }
  const list = memPosts();
  const i = list.findIndex((x) => x.cohort === cohort && x.course === course && x.day === day);
  if (i >= 0) list[i] = { ...list[i], ...row }; else list.push(row);
}

// 숙제 글 사진 (SQL 56): 보관함 homework의 '기수/_posts/반-날짜-…jpg'. 달이 지나면 학생 숙제 사진과 함께 지워져요.
async function setPostPhotos(cohort: string, course: "start" | "solve", day: string, change: (old: string[]) => string[]) {
  if (sb) {
    const { data: old } = await sb.from("homework_posts").select("body, photos").eq("cohort", cohort).eq("course", course).eq("day", day).maybeSingle();
    const photos = change((old?.photos as string[] | null) ?? []);
    const { error } = await sb.from("homework_posts").upsert({ cohort, course, day, body: (old?.body as string | undefined) ?? "", photos, updated_at: new Date().toISOString() }, { onConflict: "cohort,course,day" });
    if (error) throw error;
    return;
  }
  const list = memPosts();
  const row = list.find((x) => x.cohort === cohort && x.course === course && x.day === day);
  if (row) row.photos = change(row.photos ?? []);
  else list.push({ cohort, course, day, body: "", updated_at: new Date().toISOString(), photos: change([]) });
}
export async function addHomeworkPostPhotos(cohort: string, course: "start" | "solve", day: string, images: Buffer[]) {
  const stamp = Date.now().toString(36);
  const paths = images.map((_, i) => `${cohort}/_posts/${course}-${day}-${stamp}-${i + 1}.jpg`);
  for (let i = 0; i < images.length; i++) {
    if (sb) {
      const up = await sb.storage.from(BUCKET).upload(paths[i], images[i], { contentType: "image/jpeg", upsert: true });
      if (up.error) throw up.error;
    } else mem.photos[paths[i]] = `data:image/jpeg;base64,${images[i].toString("base64")}`;
  }
  await setPostPhotos(cohort, course, day, (old) => [...old, ...paths]);
}
export async function removeHomeworkPostPhoto(cohort: string, course: "start" | "solve", day: string, path: string) {
  await setPostPhotos(cohort, course, day, (old) => old.filter((x) => x !== path));
  if (sb) await sb.storage.from(BUCKET).remove([path]);
  else delete mem.photos[path];
}

// ── 숙제 사진 코멘트 (SQL 60): 쌤이 사진의 한 지점을 눌러 남기는 피드백. 학생은 자기 사진 것만 봐요 ──
export type HomeworkFeedback = { id: string; app_id: string; day: string; photo_path: string; x: number; y: number; body: string; created_at: string; reply?: string | null; replied_at?: string | null };
const memFeedback = (): HomeworkFeedback[] => ((mem as unknown as { hwFeedback?: HomeworkFeedback[] }).hwFeedback ??= []);
export async function listHomeworkFeedback(appIds: string[]): Promise<HomeworkFeedback[]> {
  const ok = appIds.filter(isUuid);
  if (ok.length === 0) return [];
  if (sb) {
    const db = sb;
    return inChunks(ok, (chunk) => allRows<HomeworkFeedback>((from, to) => db.from("homework_feedback").select("id, app_id, day, photo_path, x, y, body, created_at, reply, replied_at").in("app_id", chunk).order("created_at").order("id").range(from, to)));
  }
  return memFeedback().filter((f) => ok.includes(f.app_id));
}
export async function addHomeworkFeedback(row: Omit<HomeworkFeedback, "id" | "created_at">): Promise<HomeworkFeedback> {
  if (sb) {
    const { data, error } = await sb.from("homework_feedback").insert(row).select("id, app_id, day, photo_path, x, y, body, created_at, reply, replied_at").single();
    if (error) throw error;
    return data as HomeworkFeedback;
  }
  const f = { ...row, id: crypto.randomUUID(), created_at: new Date().toISOString() };
  memFeedback().push(f);
  return f;
}
export async function deleteHomeworkFeedback(id: string) {
  if (!isUuid(id)) return;
  if (sb) {
    const { error } = await sb.from("homework_feedback").delete().eq("id", id);
    if (error) throw error;
    return;
  }
  const list = memFeedback();
  const i = list.findIndex((f) => f.id === id);
  if (i >= 0) list.splice(i, 1);
}

// 숙제 검사 표시 (SQL 61): 쌤이 사진을 보고 넘기면 검사한 시각, 코멘트 없이 넘겼으면 '참 잘했어요' 도장(good)
export async function setHomeworkReview(app_id: string, day: string, stamp: "good" | null) {
  const patch = { reviewed_at: new Date().toISOString(), stamp };
  if (sb) {
    const { error } = await sb.from("homework").update(patch).eq("app_id", app_id).eq("day", day);
    if (error) throw error;
    return;
  }
  const row = mem.homework.find((x) => x.app_id === app_id && x.day === day);
  if (row) Object.assign(row, patch);
}
// 학생 답글: 자기 신청(appIds)의 코멘트에만
export async function setFeedbackReply(id: string, appIds: string[], reply: string) {
  if (!isUuid(id) || appIds.length === 0) return false;
  const patch = { reply: reply || null, replied_at: reply ? new Date().toISOString() : null };
  if (sb) {
    const { data, error } = await sb.from("homework_feedback").update(patch).eq("id", id).in("app_id", appIds).select("id");
    if (error) throw error;
    return (data?.length ?? 0) > 0;
  }
  const f = memFeedback().find((x) => x.id === id && appIds.includes(x.app_id));
  if (f) Object.assign(f, patch);
  return !!f;
}

// 지난 기수 숙제 사진 지우기 (스티커 기록은 남김)
export async function deletePhotosBefore(cohort: string): Promise<number> {
  let n = 0;
  if (sb) {
    const { data: folders } = await sb.storage.from(BUCKET).list("", { limit: 1000 });
    for (const f of folders ?? []) {
      if (!(f.name < cohort)) continue;
      const { data: apps } = await sb.storage.from(BUCKET).list(f.name, { limit: 1000 });
      for (const a of apps ?? []) {
        const { data: files } = await sb.storage.from(BUCKET).list(`${f.name}/${a.name}`, { limit: 1000 });
        const paths = (files ?? []).map((x) => `${f.name}/${a.name}/${x.name}`);
        if (paths.length) {
          await sb.storage.from(BUCKET).remove(paths);
          n += paths.length;
        }
      }
    }
    return n;
  }
  for (const k of Object.keys(mem.photos)) if (k.split("/")[0] < cohort) { delete mem.photos[k]; n++; }
  return n;
}

// ── 스티커판 완성 선물 ───────────────────────────
export type GiftItem = { id: string; cohort: string; name: string; quantity: number | null; created_at: string };
export type GiftDraw = {
  id: string; cohort: string; student_key: string; app_id: string | null; name: string; klass: string; kind: string;
  gift_id: string | null; gift_name: string; code: string; drawn_at: string; sent_at: string | null;
};
const memGifts: { items: GiftItem[]; draws: GiftDraw[] } = ((globalThis as { __vellaGifts?: { items: GiftItem[]; draws: GiftDraw[] } }).__vellaGifts ??= { items: [], draws: [] });

export async function listGiftItems(cohort: string): Promise<GiftItem[]> {
  if (sb) {
    const { data, error } = await sb.from("gift_items").select("*").eq("cohort", cohort).order("created_at");
    if (error) throw error;
    return data as GiftItem[];
  }
  return memGifts.items.filter((g) => g.cohort === cohort);
}

export async function saveGiftItem(g: { id?: string; cohort: string; name: string; quantity: number | null }) {
  if (sb) {
    const { error } = g.id
      ? await sb.from("gift_items").update({ name: g.name, quantity: g.quantity }).eq("id", g.id)
      : await sb.from("gift_items").insert({ cohort: g.cohort, name: g.name, quantity: g.quantity });
    if (error) throw error;
    return;
  }
  const old = g.id ? memGifts.items.find((x) => x.id === g.id) : undefined;
  if (old) Object.assign(old, { name: g.name, quantity: g.quantity });
  else memGifts.items.push({ id: crypto.randomUUID(), cohort: g.cohort, name: g.name, quantity: g.quantity, created_at: new Date().toISOString() });
}

export async function deleteGiftItem(id: string) {
  if (!isUuid(id)) return;
  if (sb) {
    const { error } = await sb.from("gift_items").delete().eq("id", id);
    if (error) throw error;
    return;
  }
  memGifts.items = memGifts.items.filter((g) => g.id !== id);
  for (const d of memGifts.draws) if (d.gift_id === id) d.gift_id = null;
}

export async function listGiftDraws(cohort: string): Promise<GiftDraw[]> {
  if (sb) {
    const db = sb;
    return allRows<GiftDraw>((from, to) => db.from("gift_draws").select("*").eq("cohort", cohort).order("drawn_at", { ascending: false }).order("id").range(from, to));
  }
  return memGifts.draws.filter((d) => d.cohort === cohort).sort((a, b) => b.drawn_at.localeCompare(a.drawn_at));
}

export async function getGiftDraw(cohort: string, studentKey: string): Promise<GiftDraw | null> {
  if (sb) {
    const { data, error } = await sb.from("gift_draws").select("*").eq("cohort", cohort).eq("student_key", studentKey).maybeSingle();
    if (error) throw error;
    return (data as GiftDraw) ?? null;
  }
  return memGifts.draws.find((d) => d.cohort === cohort && d.student_key === studentKey) ?? null;
}

// 뽑기: DB 함수(draw_gift)가 잠금을 걸고 남은 수량 기준으로 정해요. 이미 뽑았으면 그 기록을 돌려줘요.
export async function drawGift(p: { cohort: string; student_key: string; app_id: string; name: string; klass: string; kind: string; code: string }): Promise<GiftDraw> {
  if (sb) {
    const { data, error } = await sb.rpc("draw_gift", {
      p_cohort: p.cohort, p_student_key: p.student_key, p_app_id: p.app_id, p_name: p.name, p_klass: p.klass, p_kind: p.kind, p_code: p.code,
    });
    if (error) throw error;
    return (Array.isArray(data) ? data[0] : data) as GiftDraw;
  }
  const existing = memGifts.draws.find((d) => d.cohort === p.cohort && d.student_key === p.student_key);
  if (existing) return existing;
  const used = (id: string) => memGifts.draws.filter((d) => d.cohort === p.cohort && d.gift_id === id).length;
  const items = memGifts.items.filter((g) => g.cohort === p.cohort);
  const limited = items.filter((g) => g.quantity !== null && g.quantity - used(g.id) > 0);
  let chosen: GiftItem | undefined;
  if (limited.length) {
    const total = limited.reduce((s, g) => s + (g.quantity! - used(g.id)), 0);
    let r = Math.random() * total;
    chosen = limited.find((g) => (r -= g.quantity! - used(g.id)) < 0) ?? limited.at(-1);
  } else {
    const unlimited = items.filter((g) => g.quantity === null);
    chosen = unlimited[Math.floor(Math.random() * unlimited.length)];
  }
  const row: GiftDraw = { ...p, id: crypto.randomUUID(), gift_id: chosen?.id ?? null, gift_name: chosen?.name ?? "벨라토익 선물", drawn_at: new Date().toISOString(), sent_at: null };
  memGifts.draws.push(row);
  return row;
}

export async function setGiftSent(ids: string[], sent: boolean) {
  const ok = ids.filter(isUuid);
  if (ok.length === 0) return;
  const sent_at = sent ? new Date().toISOString() : null;
  if (sb) {
    const db = sb;
    await inChunks(ok, async (chunk) => {
      const { error } = await db.from("gift_draws").update({ sent_at }).in("id", chunk);
      if (error) throw error;
      return [];
    });
    return;
  }
  for (const d of memGifts.draws) if (ok.includes(d.id)) d.sent_at = sent_at;
}

// 인강 주문 지우기 (30분 자동 취소 후 7일 지난 주문 정리용). 수강증 사진도 함께 지워요.
export async function deleteYbmOrders(ids: string[]) {
  const ok = ids.filter(isUuid);
  if (ok.length === 0) return;
  const photos = (await listYbmOrders()).filter((o) => ok.includes(o.id) && o.proof_path).map((o) => o.proof_path!);
  if (sb) {
    if (photos.length) await sb.storage.from(YBM_BUCKET).remove(photos);
    const db = sb;
    await inChunks(ok, async (chunk) => {
      const { error } = await db.from("ybm_orders").delete().in("id", chunk);
      if (error) throw error;
      return [];
    });
    return;
  }
  for (const p of photos) delete mem.photos[p];
  mem.ybmOrders = mem.ybmOrders.filter((o) => !ok.includes(o.id));
  for (const e of mem.depositEvents) if (e.ybm_order_id && ok.includes(e.ybm_order_id)) e.ybm_order_id = null;
}

// 입금 대기 신청·주문만 (30분 자동 취소 점검용, 전체를 읽지 않아 가벼워요)
export async function listPendingApplications(): Promise<Application[]> {
  if (sb) {
    const db = sb;
    return allRows<Application>((from, to) => db.from("applications").select(APP_COLS).eq("status", "pending").order("created_at").order("id").range(from, to));
  }
  return mem.apps.filter((a) => a.status === "pending");
}

export async function listPendingYbmOrders(): Promise<YbmOrder[]> {
  if (sb) {
    const { data, error } = await sb.from("ybm_orders").select("*").eq("status", "pending");
    if (error) throw error;
    return data as YbmOrder[];
  }
  return mem.ybmOrders.filter((o) => o.status === "pending");
}

// ── 구글·카카오 로그인 연결 (SQL 39) ─────────────
// provider + subject(구글 sub · 카카오 회원번호) → 학생 번호(account_id). 신청서 applications.account_id와 같은 번호예요.
export type LoginLink = {
  provider: "google" | "kakao";
  subject: string;
  account_id: string;
  email: string | null;
  nickname: string | null;
  photo_url?: string | null; // 카카오·구글 프로필 사진 (SQL 47)
  created_at: string;
  last_login_at: string | null;
};

export async function getLoginLink(provider: LoginLink["provider"], subject: string): Promise<LoginLink | null> {
  if (sb) {
    const { data, error } = await sb.from("login_links").select("*").eq("provider", provider).eq("subject", subject).maybeSingle();
    if (error) throw error;
    return (data as LoginLink) ?? null;
  }
  return mem.loginLinks.find((l) => l.provider === provider && l.subject === subject) ?? null;
}

export async function listLoginLinks(accountIds: string[]): Promise<LoginLink[]> {
  const ok = [...new Set(accountIds.filter(isUuid))];
  if (ok.length === 0) return [];
  if (sb) {
    const db = sb;
    return inChunks(ok, async (chunk) => {
      const { data, error } = await db.from("login_links").select("*").in("account_id", chunk).order("created_at");
      if (error) throw error;
      return data as LoginLink[];
    });
  }
  return mem.loginLinks.filter((l) => ok.includes(l.account_id));
}

// 연결 저장 (이미 있으면 학생 번호·이메일·별명만 바꿔요) + 마지막 로그인 시각
export async function saveLoginLink(l: Pick<LoginLink, "provider" | "subject" | "account_id" | "email" | "nickname"> & { photo_url?: string | null }) {
  const row = { ...l, last_login_at: new Date().toISOString() };
  if (sb) {
    const { error } = await sb.from("login_links").upsert(row, { onConflict: "provider,subject" });
    if (error) throw error;
    return;
  }
  const old = mem.loginLinks.find((x) => x.provider === l.provider && x.subject === l.subject);
  if (old) Object.assign(old, row);
  else mem.loginLinks.push({ ...row, created_at: row.last_login_at });
}

export async function touchLoginLink(provider: LoginLink["provider"], subject: string, patch: Pick<LoginLink, "email" | "nickname"> & { photo_url?: string | null }) {
  const row = { ...patch, last_login_at: new Date().toISOString() };
  if (sb) {
    const { error } = await sb.from("login_links").update(row).eq("provider", provider).eq("subject", subject);
    if (error) throw error;
    return;
  }
  const old = mem.loginLinks.find((x) => x.provider === provider && x.subject === subject);
  if (old) Object.assign(old, row);
}

export async function deleteLoginLink(provider: LoginLink["provider"], subject: string) {
  if (sb) {
    const { error } = await sb.from("login_links").delete().eq("provider", provider).eq("subject", subject);
    if (error) throw error;
    return;
  }
  mem.loginLinks = mem.loginLinks.filter((x) => !(x.provider === provider && x.subject === subject));
}

// 이 학생 번호로 묶인 신청 (로그인할 때만 읽어요)
export async function appIdsByAccount(accountId: string): Promise<string[]> {
  if (!isUuid(accountId)) return [];
  if (sb) { const { data, error } = await sb.from("applications").select("id").eq("account_id", accountId); if (error) throw error; return (data as { id: string }[]).map((x) => x.id); }
  return mem.apps.filter((a) => a.account_id === accountId).map((a) => a.id);
}
// 같은 이름의 신청 (계정 합치기 안내용)
export async function listAppsByName(name: string): Promise<Application[]> {
  if (sb) { const { data, error } = await sb.from("applications").select(APP_COLS).eq("name", name).limit(200); if (error) throw error; return data as Application[]; }
  return mem.apps.filter((a) => a.name === name);
}
export async function appsByAccount(accountId: string): Promise<Application[]> {
  if (!isUuid(accountId)) return [];
  if (sb) {
    const { data, error } = await sb.from("applications").select(APP_COLS).eq("account_id", accountId);
    if (error) throw error;
    return data as Application[];
  }
  return mem.apps.filter((a) => a.account_id === accountId);
}

// 신청을 학생 번호에 묶어요: attach = 번호가 없던 신청, mergeFrom = 이 번호로 합칠 다른 번호(신청·로그인 연결 모두 옮겨요)
export async function linkAccount(accountId: string, attach: string[], mergeFrom: string[]) {
  forget("apps:");
  const ok = attach.filter(isUuid);
  const from = mergeFrom.filter((x) => isUuid(x) && x !== accountId);
  if (sb) {
    const db = sb;
    await inChunks(ok, async (chunk) => {
      const { error } = await db.from("applications").update({ account_id: accountId }).in("id", chunk).is("account_id", null);
      if (error) throw error;
      return [];
    });
    for (const m of from) {
      const a = await db.from("applications").update({ account_id: accountId }).eq("account_id", m);
      if (a.error) throw a.error;
      const b = await db.from("login_links").update({ account_id: accountId }).eq("account_id", m);
      if (b.error) throw b.error;
    }
    return;
  }
  for (const a of mem.apps) if ((ok.includes(a.id) && !a.account_id) || (a.account_id && from.includes(a.account_id))) a.account_id = accountId;
  for (const l of mem.loginLinks) if (from.includes(l.account_id)) l.account_id = accountId;
}


// ── 개인번호 6자리 · 첫토익 모의고사 성적 (SQL 43, 규칙 lib/mockScores.ts) ──

export type ExamResultRow = {
  result_id: string;
  exam_id: string;
  exam_title: string;
  exam_date: string;
  session: number | null;
  answer_key: string | null;
  student_no: string | null;
  name: string;
  birth: string | null;
  lc_correct: number;
  lc_score: number;
  rc_correct: number;
  rc_score: number;
  total: number;
  parts: { part: number; correct: number; total: number }[];
  wrong: { q: number; part: number; answer: string; chosen: string | null }[];
  comment: string | null;
  part_comments: { part: number; comment: string }[];
  blank_sheet: boolean;
  report_pdf_url: string | null;
  linked_no: string | null;
  match_status: MatchStatus;
  match_note: string | null;
  received_at?: string;
  updated_at?: string;
};

// 새 개인번호: 장부(student_numbers)에 먼저 넣어서 겹치지 않게 해요 (이미 있으면 다른 번호로 다시)
export async function reserveStudentNo(): Promise<string> {
  for (let i = 0; i < 30; i++) {
    const no = randomStudentNo();
    if (sb) {
      const { error } = await sb.from("student_numbers").insert({ no });
      if (!error) return no;
      if (error.code !== "23505") throw error; // 23505 = 이미 있는 번호 → 다시 뽑기
      continue;
    }
    const list = (mem.studentNumbers ??= []);
    if (!list.includes(no)) {
      list.push(no);
      return no;
    }
  }
  throw new Error("개인번호를 만들지 못했어요");
}

// 이 개인번호들을 가진 신청 (이름 확인·연결용, 환불·취소 포함)
export async function appsByStudentNos(nos: string[]): Promise<Pick<Application, "id" | "name" | "student_no" | "cohort" | "kind" | "course" | "track" | "slot" | "status" | "created_at">[]> {
  const ok = [...new Set(nos.filter((n) => /^[0-9]{6}$/.test(n)))];
  if (ok.length === 0) return [];
  if (sb) {
    const db = sb;
    return inChunks(ok, async (chunk) => {
      const { data, error } = await db.from("applications").select("id,name,student_no,cohort,kind,course,track,slot,status,created_at").in("student_no", chunk);
      if (error) throw error;
      return data as Application[];
    });
  }
  return mem.apps.filter((a) => a.student_no && ok.includes(a.student_no));
}

export async function getExamResults(ids: string[]): Promise<ExamResultRow[]> {
  const ok = [...new Set(ids.filter(isUuid))];
  if (ok.length === 0) return [];
  if (sb) {
    const db = sb;
    return inChunks(ok, async (chunk) => {
      const { data, error } = await db.from("firsttoeic_exam_results").select("*").in("result_id", chunk);
      if (error) throw error;
      return data as ExamResultRow[];
    });
  }
  return (mem.examResults ?? []).filter((r) => ok.includes(r.result_id));
}

// 학생 화면: 내 개인번호에 연결된 성적만 (최근 시험이 위)
export async function examResultsByNos(nos: string[]): Promise<ExamResultRow[]> {
  const ok = [...new Set(nos.filter((n) => /^[0-9]{6}$/.test(n)))];
  if (ok.length === 0) return [];
  if (sb) {
    const { data, error } = await sb.from("firsttoeic_exam_results").select("*").in("linked_no", ok).order("exam_date", { ascending: false }).order("session", { ascending: false, nullsFirst: false });
    if (error) throw error;
    return data as ExamResultRow[];
  }
  return (mem.examResults ?? []).filter((r) => r.linked_no && ok.includes(r.linked_no)).sort((a, b) => b.exam_date.localeCompare(a.exam_date) || (b.session ?? -1) - (a.session ?? -1));
}

// 관리 화면: 받은 성적 전부 (최근 시험이 위, 1,000줄씩 끝까지)
export async function listExamResults(): Promise<ExamResultRow[]> {
  if (sb) {
    const db = sb;
    return allRows<ExamResultRow>((from, to) => db.from("firsttoeic_exam_results").select("*").order("exam_date", { ascending: false }).order("session", { ascending: false, nullsFirst: false }).order("name").order("result_id").range(from, to));
  }
  return [...(mem.examResults ?? [])].sort((a, b) => b.exam_date.localeCompare(a.exam_date) || a.name.localeCompare(b.name));
}

// 받기: result_id가 같으면 덮어쓰기 (받은 시각은 처음 그대로)
export async function upsertExamResults(rows: ExamResultRow[]) {
  if (rows.length === 0) return;
  const now = new Date().toISOString();
  const withTime = rows.map(({ received_at: _r, ...r }) => ({ ...r, updated_at: now }));
  if (sb) {
    const { error } = await sb.from("firsttoeic_exam_results").upsert(withTime, { onConflict: "result_id" });
    if (error) throw error;
    return;
  }
  const list = (mem.examResults ??= []);
  for (const r of withTime) {
    const old = list.find((x) => x.result_id === r.result_id);
    if (old) Object.assign(old, r);
    else list.push({ ...r, received_at: now });
  }
}

// 관리자 연결·연결 풀기·삭제
export async function updateExamResult(resultId: string, patch: Pick<ExamResultRow, "linked_no" | "match_status" | "match_note">) {
  if (!isUuid(resultId)) return;
  const row = { ...patch, updated_at: new Date().toISOString() };
  if (sb) {
    const { error } = await sb.from("firsttoeic_exam_results").update(row).eq("result_id", resultId);
    if (error) throw error;
    return;
  }
  const r = (mem.examResults ?? []).find((x) => x.result_id === resultId);
  if (r) Object.assign(r, row);
}
export async function deleteExamResults(ids: string[]) {
  const ok = ids.filter(isUuid);
  if (ok.length === 0) return;
  if (sb) {
    const { error } = await sb.from("firsttoeic_exam_results").delete().in("result_id", ok);
    if (error) throw error;
    return;
  }
  mem.examResults = (mem.examResults ?? []).filter((r) => !ok.includes(r.result_id));
}

// 학생 연결 확인이 필요한 성적 수 (관리 [모의고사] 탭 빨간 숫자)
export async function countExamReview(): Promise<number> {
  if (sb) {
    const { count, error } = await sb.from("firsttoeic_exam_results").select("result_id", { count: "exact", head: true }).eq("match_status", "review");
    if (error) throw error;
    return count ?? 0;
  }
  return (mem.examResults ?? []).filter((r) => r.match_status === "review").length;
}

// ── 학생 '내 정보' (SQL 44, 규칙 lib/profile.ts) ──
export type StudentProfile = { student_no: string; phone: string | null; target_score: number | null; reasons: string[]; reason_note: string | null; admin_note?: string | null; /* 쌤만 보는 특이사항 (SQL 63) */ updated_at?: string; last_login_at?: string | null; last_login_via?: string | null; last_seen_at?: string | null };

export async function getStudentProfiles(nos: string[]): Promise<StudentProfile[]> {
  const ok = [...new Set(nos.filter((n) => /^[1-9][0-9]{5}$/.test(n)))];
  if (ok.length === 0) return [];
  if (sb) {
    const db = sb;
    return inChunks(ok, async (chunk) => {
      const { data, error } = await db.from("student_profiles").select("student_no,phone,target_score,reasons,reason_note,updated_at,last_login_at,last_login_via,last_seen_at,admin_note").in("student_no", chunk);
      if (error) throw error;
      return data as StudentProfile[];
    });
  }
  return (mem.profiles ?? []).filter((p) => ok.includes(p.student_no));
}

// 칸 하나씩 저장 (한 장에 한 질문): 없으면 만들고, 있으면 그 칸만 바꿔요
// 쌤 메모(특이사항)만 저장: updated_at(학생이 내 정보를 고친 시각)은 건드리지 않아요
export async function saveStudentNote(no: string, note: string) {
  if (!/^[1-9][0-9]{5}$/.test(no)) return;
  if (sb) {
    const { error } = await sb.from("student_profiles").upsert({ student_no: no, admin_note: note || null }, { onConflict: "student_no" });
    if (error) throw error;
    return;
  }
  const list = (mem.profiles ??= []);
  const old = list.find((p) => p.student_no === no);
  if (old) old.admin_note = note || null;
  else list.push({ student_no: no, phone: null, target_score: null, reasons: [], reason_note: null, admin_note: note || null });
}

export async function saveStudentProfile(no: string, patch: Partial<Omit<StudentProfile, "student_no" | "updated_at">>) {
  if (!/^[1-9][0-9]{5}$/.test(no)) return;
  const row = { student_no: no, ...patch, updated_at: new Date().toISOString() };
  if (sb) {
    const { error } = await sb.from("student_profiles").upsert(row, { onConflict: "student_no" });
    if (error) throw error;
    return;
  }
  const list = (mem.profiles ??= []);
  const old = list.find((p) => p.student_no === no);
  if (old) Object.assign(old, row);
  else list.push({ phone: null, target_score: null, reasons: [], reason_note: null, ...row });
}

// ── 비수강생(잠재 고객, SQL 49) ──────────────────
// 카카오·구글 계정으로 특강을 신청한 비수강생. 개인번호를 받아 모의고사 성적을 봐요. 나중에 수강 등록하면 같은 번호로 이어져요.
export type Prospect = {
  id: string;
  account_id: string;
  student_no: string | null;
  name: string;
  phone: string | null;
  news_opt_in: boolean; // '벨라토익 소식 받을게요'
  news_opt_in_at: string | null;
  created_at: string;
  updated_at: string;
};

export async function getProspectByAccount(accountId: string | null): Promise<Prospect | null> {
  if (!accountId || !isUuid(accountId)) return null;
  return memo(`prospect:${accountId}`, async () => {
    if (sb) {
      const { data, error } = await sb.from("prospects").select("*").eq("account_id", accountId).maybeSingle();
      if (error) throw error;
      return (data as Prospect | null) ?? null;
    }
    return (mem.prospects ?? []).find((x) => x.account_id === accountId) ?? null;
  });
}

export async function listProspects(): Promise<Prospect[]> {
  if (sb) {
    const db = sb;
    return allRows<Prospect>((from, to) => db.from("prospects").select("*").order("created_at", { ascending: false }).order("id").range(from, to));
  }
  return [...(mem.prospects ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function prospectsByNos(nos: string[]): Promise<Prospect[]> {
  const ok = [...new Set(nos.filter((n) => /^[0-9]{6}$/.test(n)))];
  if (ok.length === 0) return [];
  if (sb) {
    const db = sb;
    return inChunks(ok, async (chunk) => {
      const { data, error } = await db.from("prospects").select("*").in("student_no", chunk);
      if (error) throw error;
      return data as Prospect[];
    });
  }
  return (mem.prospects ?? []).filter((x) => x.student_no && ok.includes(x.student_no));
}

export async function createProspect(row: Pick<Prospect, "account_id" | "student_no" | "name" | "phone" | "news_opt_in">): Promise<Prospect> {
  const now = new Date().toISOString();
  const full = { ...row, news_opt_in_at: row.news_opt_in ? now : null };
  forget(`prospect:${row.account_id}`);
  if (sb) {
    const { data, error } = await sb.from("prospects").insert(full).select("*").single();
    if (error) throw error;
    return data as Prospect;
  }
  const created: Prospect = { ...full, id: crypto.randomUUID(), created_at: now, updated_at: now };
  (mem.prospects ??= []).push(created);
  return created;
}

export async function updateProspect(id: string, accountId: string, patch: Partial<Pick<Prospect, "name" | "phone" | "news_opt_in" | "news_opt_in_at" | "student_no">>) {
  if (!isUuid(id)) return;
  const row = { ...patch, updated_at: new Date().toISOString() };
  forget(`prospect:${accountId}`);
  if (sb) {
    const { error } = await sb.from("prospects").update(row).eq("id", id);
    if (error) throw error;
    return;
  }
  const old = (mem.prospects ?? []).find((x) => x.id === id);
  if (old) Object.assign(old, row);
}

// 비수강생의 특강 신청
export async function specialRegistrationsOfProspect(prospectId: string): Promise<SpecialRegistration[]> {
  if (!isUuid(prospectId)) return [];
  if (sb) {
    const { data, error } = await sb.from("special_lecture_registrations").select("*").eq("prospect_id", prospectId).order("created_at");
    if (error) throw error;
    return data as SpecialRegistration[];
  }
  return mem.specialRegistrations.filter((r) => r.prospect_id === prospectId);
}

// 1.1: 이 회차에 지금 저장된 결과 (지울 것·이어받을 연결 찾기용, 이름·연결만)
export async function examRowsOf(examId: string): Promise<Pick<ExamResultRow, "result_id" | "name" | "match_status" | "linked_no">[]> {
  if (!isUuid(examId)) return [];
  if (sb) {
    const { data, error } = await sb.from("firsttoeic_exam_results").select("result_id,name,match_status,linked_no").eq("exam_id", examId);
    if (error) throw error;
    return data as Pick<ExamResultRow, "result_id" | "name" | "match_status" | "linked_no">[];
  }
  return (mem.examResults ?? []).filter((r) => r.exam_id === examId);
}

// ── 모의고사 회차 공개 스위치 (SQL 46) ── 표에 없는 회차는 비공개
export type ExamInfoRow = { exam_id: string; title: string; exam_date: string; session: number | null; published: boolean; published_at: string | null; updated_at?: string };
export async function listExams(): Promise<ExamInfoRow[]> {
  if (sb) {
    const db = sb;
    return allRows<ExamInfoRow>((from, to) => db.from("firsttoeic_exams").select("exam_id,title,exam_date,session,published,published_at,updated_at").order("exam_date", { ascending: false }).order("exam_id").range(from, to));
  }
  return [...(mem.exams ?? [])];
}
export async function publishedExamIds(ids: string[]): Promise<Set<string>> {
  const ok = [...new Set(ids.filter(isUuid))];
  if (ok.length === 0) return new Set();
  if (sb) {
    const { data, error } = await sb.from("firsttoeic_exams").select("exam_id").in("exam_id", ok).eq("published", true);
    if (error) throw error;
    return new Set((data as { exam_id: string }[]).map((r) => r.exam_id));
  }
  return new Set((mem.exams ?? []).filter((e) => e.published && ok.includes(e.exam_id)).map((e) => e.exam_id));
}
// 받을 때: 회차 이름·날짜만 새로 적고 공개 여부는 그대로. 처음이면 공개로 만들어져요 (SQL 126, 2026-12-18 Vella: 받는 즉시 학생이 보게 · DB 기본값 published true)
export async function upsertExamInfo(e: { exam_id: string; title: string; exam_date: string; session: number | null }) {
  const now = new Date().toISOString();
  if (sb) {
    const { error } = await sb.from("firsttoeic_exams").upsert({ ...e, updated_at: now }, { onConflict: "exam_id" });
    if (error) throw error;
    return;
  }
  const list = (mem.exams ??= []);
  const old = list.find((x) => x.exam_id === e.exam_id);
  if (old) Object.assign(old, e, { updated_at: now });
  else list.push({ ...e, published: true, published_at: now, updated_at: now });
}
export async function setExamPublished(examId: string, published: boolean) {
  if (!isUuid(examId)) return;
  const patch = { published, published_at: published ? new Date().toISOString() : null, updated_at: new Date().toISOString() };
  if (sb) {
    const { error } = await sb.from("firsttoeic_exams").update(patch).eq("exam_id", examId);
    if (error) throw error;
    return;
  }
  const e = (mem.exams ?? []).find((x) => x.exam_id === examId);
  if (e) Object.assign(e, patch);
}

// ── 잠재 고객 관리 (SQL 101, 관리 [운영]) ─────────
// 카카오·구글 계정 번호(account_id)마다 상태와 쌤 메모. 학생에게는 안 보여요.
export type LeadStatus = "todo" | "contacted" | "joined" | "pass";
export type LeadNote = { account_id: string; status: LeadStatus; note: string | null; updated_at: string };

export async function listLeadNotes(): Promise<LeadNote[]> {
  if (sb) {
    const db = sb;
    return allRows<LeadNote>((from, to) => db.from("lead_notes").select("*").order("account_id").range(from, to));
  }
  return [...(mem.leadNotes ?? [])];
}

export async function saveLeadNote(row: Pick<LeadNote, "account_id" | "status" | "note">) {
  const full = { ...row, updated_at: new Date().toISOString() };
  if (sb) {
    const { error } = await sb.from("lead_notes").upsert(full, { onConflict: "account_id" });
    if (error) throw error;
    return;
  }
  mem.leadNotes = [...(mem.leadNotes ?? []).filter((x) => x.account_id !== row.account_id), full];
}

// 모든 카카오·구글 계정 (관리 [운영]의 '가입만 한 사람' 찾기용)
export async function listAllLoginLinks(): Promise<LoginLink[]> {
  if (sb) {
    const db = sb;
    return allRows<LoginLink>((from, to) => db.from("login_links").select("*").order("created_at", { ascending: false }).order("subject").range(from, to));
  }
  return [...mem.loginLinks];
}

// ── 숙제 사진 돌리기 (2026-12-15 Vella: 돌아간 채 올라온 사진을 쌤이 검사 화면에서 바르게) ──
// 사진 파일 자체를 90도 돌려 새 이름으로 저장하고(같은 이름으로 덮어쓰면 예전 그림이 한동안 남아 보일 수 있어요),
// 제출 기록의 사진 경로와 그 사진에 단 코멘트 위치를 함께 바꿔요. turn: 1 = 오른쪽(시계 방향), -1 = 왼쪽.
export const turnPoint = (x: number, y: number, turn: 1 | -1) => (turn === 1 ? { x: 1 - y, y: x } : { x: y, y: 1 - x });
export async function rotateHomeworkPhoto(app_id: string, day: string, path: string, turn: 1 | -1): Promise<{ path: string; url: string } | null> {
  if (!sb || !isUuid(app_id)) return null;
  const { data: row, error: readError } = await sb.from("homework").select("photo_path, photos").eq("app_id", app_id).eq("day", day).maybeSingle();
  if (readError) throw readError;
  const photos: string[] = (row?.photos as string[] | null) ?? [];
  if (!row || (!photos.includes(path) && row.photo_path !== path)) return null;
  const file = await sb.storage.from(BUCKET).download(path);
  if (file.error || !file.data) return null;
  const sharp = (await import("sharp")).default;
  const turned = await sharp(Buffer.from(await file.data.arrayBuffer())).rotate(turn === 1 ? 90 : 270).jpeg({ quality: 88 }).toBuffer();
  const next = `${path.replace(/(-r[0-9a-z]+)?\.jpg$/i, "")}-r${Date.now().toString(36)}.jpg`;
  const up = await sb.storage.from(BUCKET).upload(next, turned, { contentType: "image/jpeg", upsert: false });
  if (up.error) throw up.error;
  const patch = { photos: photos.map((x) => (x === path ? next : x)), ...(row.photo_path === path ? { photo_path: next } : {}) };
  const { error } = await sb.from("homework").update(patch).eq("app_id", app_id).eq("day", day);
  if (error) {
    await sb.storage.from(BUCKET).remove([next]);
    throw error;
  }
  // 코멘트 핀: 사진과 같이 돌려요
  const { data: pins } = await sb.from("homework_feedback").select("id, x, y").eq("app_id", app_id).eq("photo_path", path);
  for (const f of pins ?? []) {
    await sb.from("homework_feedback").update({ photo_path: next, ...turnPoint(Number(f.x), Number(f.y), turn) }).eq("id", f.id);
  }
  await sb.storage.from(BUCKET).remove([path]);
  forget("stamps");
  const url = await photoUrl(next);
  return url ? { path: next, url } : null;
}

// ── 특강 후기 캡처 보관 (SQL 106, 2026-12-15 Vella: 쌤이 후기를 볼 수 있게 · 특강 3일 뒤 자동 삭제) ──
// 줄인 캡처(가로 900px)를 비공개 보관함 receipts의 'reviews/특강id/신청id.jpg'에 둬요. 실패해도 후기 확인은 그대로 통과해요.
export const REVIEW_KEEP_DAYS = 3;
export async function saveReviewImage(lectureId: string, appId: string, image: Buffer): Promise<string | null> {
  if (!sb || !isUuid(lectureId) || !isUuid(appId)) return null;
  const path = `reviews/${lectureId}/${appId}.jpg`;
  const up = await sb.storage.from(RECEIPT_BUCKET).upload(path, image, { contentType: "image/jpeg", upsert: true });
  return up.error ? null : path;
}
export async function reviewImageUrls(paths: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (!sb || paths.length === 0) return out;
  const { data } = await sb.storage.from(RECEIPT_BUCKET).createSignedUrls(paths, 60 * 10);
  for (const d of data ?? []) if (d.signedUrl && d.path) out.set(d.path, d.signedUrl);
  return out;
}
// 특강 날짜 + 3일이 지난 후기 캡처를 지워요 (확인 기록은 남아요). lectureIds = 지울 특강.
export async function purgeReviewImages(lectureIds: string[]): Promise<number> {
  const ok = lectureIds.filter(isUuid);
  if (!sb || ok.length === 0) return 0;
  const { data, error } = await sb.from("special_review_passes").select("special_lecture_id, application_id, image_path").in("special_lecture_id", ok).not("image_path", "is", null);
  if (error || !data?.length) return 0;
  await sb.storage.from(RECEIPT_BUCKET).remove(data.map((r) => r.image_path as string));
  await sb.from("special_review_passes").update({ image_path: null }).in("special_lecture_id", ok).not("image_path", "is", null);
  return data.length;
}

// ── 자료실 자료 (SQL 109) ── 제목 + 구글 드라이브 링크만 저장해요 (파일은 드라이브에).
export async function listClassFiles(cohorts?: string[]): Promise<ClassFile[]> {
  if (cohorts && cohorts.length === 0) return [];
  if (sb) {
    let q = sb.from("class_files").select("*").order("sort_order").order("created_at");
    if (cohorts) q = q.in("cohort", cohorts);
    const { data, error } = await q;
    if (error) throw error;
    return (data ?? []) as ClassFile[];
  }
  return [...(mem.files ?? [])].filter((f) => !cohorts || cohorts.includes(f.cohort)).sort((a, b) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at));
}
export async function getClassFile(id: string): Promise<ClassFile | null> {
  if (sb) {
    if (!isUuid(id)) return null;
    const { data } = await sb.from("class_files").select("*").eq("id", id).maybeSingle();
    return (data as ClassFile) ?? null;
  }
  return (mem.files ?? []).find((f) => f.id === id) ?? null;
}
export async function addClassFile(f: Pick<ClassFile, "cohort" | "course" | "title" | "link_url" | "sort_order"> & Partial<Pick<ClassFile, "storage_path" | "file_name" | "size_bytes">>) {
  if (sb) { const { error } = await sb.from("class_files").insert(f); if (error) throw error; return; }
  (mem.files ??= []).push({ ...f, id: crypto.randomUUID(), created_at: new Date().toISOString() });
}
export async function deleteClassFile(id: string) {
  const old = await getClassFile(id);
  if (old?.storage_path) await removeStoredFiles([old.storage_path]); // 보관함 파일도 함께 지워요
  if (sb) { if (!isUuid(id)) return; const { error } = await sb.from("class_files").delete().eq("id", id); if (error) throw error; return; }
  mem.files = (mem.files ?? []).filter((f) => f.id !== id);
}

// ── 교차수강 신청 (SQL 110) ── 신청 하나 = 그날 하루 다른 시간대. 신청·날짜마다 하나.
export type CrossRow = { id: string; app_id: string; cohort: string; day: string; slot: TimeSlot; created_at: string };
export async function listCross(cohort: string, fromDay?: string): Promise<CrossRow[]> {
  if (sb) {
    return allRows<CrossRow>((from, to) => { let q = sb!.from("cross_requests").select("*").eq("cohort", cohort).order("created_at").range(from, to); if (fromDay) q = q.gte("day", fromDay); return q; });
  }
  return (mem.cross ?? []).filter((r) => r.cohort === cohort && (!fromDay || r.day >= fromDay));
}
// 내 신청의 교차수강만 (강의실·라이브: 전체 신청을 읽지 않아요)
export async function listMyCross(appIds: string[], fromDay?: string): Promise<CrossRow[]> {
  const ids = appIds.filter((x) => !sb || isUuid(x));
  if (ids.length === 0) return [];
  if (sb) {
    let q = sb.from("cross_requests").select("*").in("app_id", ids);
    if (fromDay) q = q.gte("day", fromDay);
    const { data, error } = await q;
    if (error) throw error;
    return data as CrossRow[];
  }
  return (mem.cross ?? []).filter((r) => ids.includes(r.app_id) && (!fromDay || r.day >= fromDay));
}

// ── 계정마다 쓰는 기기 (SQL 145) ──
export async function saveDevice(d: Omit<DeviceRow, "last_seen_at">) {
  const row = { ...d, last_seen_at: new Date().toISOString() };
  if (sb) { const { error } = await sb.from("login_devices").upsert(row, { onConflict: "student_no,device_id" }); if (error) throw error; return; }
  mem.devices = [...(mem.devices ?? []).filter((x) => !(x.student_no === d.student_no && x.device_id === d.device_id)), row];
}
export async function listDevices(nos?: string[]): Promise<DeviceRow[]> {
  if (sb) return allRows<DeviceRow>((from, to) => { let q = sb!.from("login_devices").select("student_no,device_id,os,via,last_seen_at,revoked_at").order("last_seen_at", { ascending: false }).order("device_id").range(from, to); if (nos) q = q.in("student_no", nos); return q; });
  return (mem.devices ?? []).filter((x) => !nos || nos.includes(x.student_no));
}
export async function revokeDevices(no: string, ids: string[]) {
  if (ids.length === 0) return;
  const at = new Date().toISOString();
  if (sb) { const { error } = await sb.from("login_devices").update({ revoked_at: at }).eq("student_no", no).in("device_id", ids); if (error) throw error; return; }
  for (const d of mem.devices ?? []) if (d.student_no === no && ids.includes(d.device_id)) d.revoked_at = at;
}
// 이 기기가 다른 기기에서 로그아웃됐는지 · 다시 로그인하면 풀려요
export async function deviceRevoked(id: string): Promise<boolean> {
  if (sb) { const { data, error } = await sb.from("login_devices").select("device_id").eq("device_id", id).not("revoked_at", "is", null).limit(1); if (error) throw error; return data.length > 0; }
  return (mem.devices ?? []).some((d) => d.device_id === id && !!d.revoked_at);
}
export async function clearDeviceRevoked(id: string) {
  if (sb) { const { error } = await sb.from("login_devices").update({ revoked_at: null }).eq("device_id", id).not("revoked_at", "is", null); if (error) throw error; return; }
  for (const d of mem.devices ?? []) if (d.device_id === id) d.revoked_at = null;
}
export async function saveCross(r: Pick<CrossRow, "app_id" | "cohort" | "day" | "slot">): Promise<CrossRow> {
  if (sb) {
    const { data, error } = await sb.from("cross_requests").upsert({ ...r, created_at: new Date().toISOString() }, { onConflict: "app_id,day" }).select("*").single();
    if (error) throw error;
    return data as CrossRow;
  }
  mem.cross = (mem.cross ?? []).filter((x) => !(x.app_id === r.app_id && x.day === r.day));
  const row = { ...r, id: crypto.randomUUID(), created_at: new Date().toISOString() };
  mem.cross.push(row);
  return row;
}
export async function deleteCross(app_id: string, day: string) {
  if (sb) { const { error } = await sb.from("cross_requests").delete().eq("app_id", app_id).eq("day", day); if (error) throw error; return; }
  mem.cross = (mem.cross ?? []).filter((x) => !(x.app_id === app_id && x.day === day));
}
