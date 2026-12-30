// ───────────────────────────────────────────────
// 가격·교재·반 정보는 여기서만 고치면 홈페이지 전체에 반영돼요.
// ───────────────────────────────────────────────

export const BOOK_PRICE = 10000; // 교재 1권당 가격
export const SHIPPING_FEE = 4000; // 택배비

export type BookId = "concept" | "start_rc" | "solve_rc1" | "solve_rc2" | "lc1" | "lc2";
export type CourseId = "start" | "solve" | "intensive";
// alt_mw·alt_tt = 주 2일 격일반(월수·화목)
// alt = 요일을 아직 정하지 않은 기존 격일반 신청 (관리 페이지에서 월수·화목으로 지정)
export type Track = "all" | "rc" | "lc" | "alt_mw" | "alt_tt" | "alt";
export type Kind = "onsite" | "online";
export type Pickup = "classroom" | "delivery";
export type Status = "pending" | "paid" | "shipped" | "refunded" | "cancelled"; // cancelled = 30분 안에 입금 미확인(timeout) 또는 관리자 취소(admin)
export type TimeSlot = "am" | "af" | "pm"; // af = 오후반 (방학 시간표 달에만 있어요, 아래 klassTimes)

// 매달 같은 책: 개념집, 시작반 RC / 달마다 번갈아 바뀌는 책: 문풀반 RC 1·2, LC 1·2
// LC는 시작반·문풀반 공통 수업이라 교재도 하나예요.
export const BOOKS: Record<BookId, string> = {
  concept: "개념집",
  start_rc: "시작반 RC",
  solve_rc1: "문풀반 RC 1",
  solve_rc2: "문풀반 RC 2",
  lc1: "LC 1",
  lc2: "LC 2",
};

export const TRACKS: Record<Track, string> = {
  all: "주 4일(종합반)",
  rc: "RC 단과",
  lc: "LC 단과",
  alt_mw: "주 2일(격일반) 월수",
  alt_tt: "주 2일(격일반) 화목",
  alt: "주 2일(격일반) 요일 미지정",
};

// 반별로 고를 수 있는 과정 (속성반은 주 4일만)
// alt는 기존 신청용이라 새로 고를 수 없어요.
export const COURSES: Record<CourseId, { label: string; tracks: Track[] }> = {
  start: { label: "시작반", tracks: ["all", "rc", "lc", "alt_mw", "alt_tt"] },
  solve: { label: "문풀반", tracks: ["all", "rc", "lc", "alt_mw", "alt_tt"] },
  intensive: { label: "속성반", tracks: ["all"] },
};

export const isAlt = (t: Track) => t === "alt_mw" || t === "alt_tt" || t === "alt";

// 강의 영상을 올릴 때 고르는 구분. 속성반은 시작반·문풀반 영상을 함께 보는 반이라
// 별도 강의 구분이 없어요.
export const LECTURE_COURSES: CourseId[] = ["start", "solve"];

// ── 교재 회차 ────────────────────────────────────
// 2026-09 = 1회차, 2026-10 = 2회차, 2026-11 = 1회차 … 달마다 번갈아요.
// 관리 페이지에서 기수별로 직접 바꿀 수도 있어요(settings의 round_<기수>).
export function roundOf(cohort: string): 1 | 2 {
  const m = /^(\d{4})-(\d{2})$/.exec(cohort);
  if (!m) return 1;
  return (Number(m[1]) * 12 + Number(m[2])) % 2 === 1 ? 1 : 2;
}

// 반·과정·회차로 지급 교재가 자동으로 정해져요 (학생이 교재를 고르는 화면은 없음)
// continuing = 시작반 격일반을 지난달에 이어 듣는 경우 (LC만 새로 받음)
export function booksFor(course: CourseId, track: Track, round: 1 | 2, continuing = false): BookId[] {
  const lc: BookId = round === 1 ? "lc1" : "lc2";
  const solveRc: BookId = round === 1 ? "solve_rc1" : "solve_rc2";
  if (course === "intensive") return ["concept", "start_rc", solveRc, lc];
  if (course === "start") {
    if (track === "rc") return ["concept", "start_rc"];
    if (track === "lc") return [lc];
    if (isAlt(track) && continuing) return [lc];
    return ["concept", "start_rc", lc];
  }
  if (track === "rc") return [solveRc];
  if (track === "lc") return [lc];
  // 문풀반 격일반은 매달 교재가 바뀌므로 이어들어도 새 교재 전부 구매해요.
  return [solveRc, lc];
}

export const CLASSROOM = "801호"; // 현장 수업 강의실 (바꾸면 학생·관리 화면 전체에 반영돼요)
// 데스크 교재 수령 시작일 (달마다 · 2026-12-17 Vella: 1월 교재는 12/28부터). 없는 달은 제한 없음(오늘부터).
// 신청서 날짜 칸의 가장 이른 날 · 서버 검사 · 학생 안내 · '교재 받으셨나요?' 팝업이 모두 이 값을 따라가요. 달이 바뀌면 여기에 한 줄 추가
export const DESK_OPEN: Record<string, string> = { "2027-01": "2026-12-28" };
/** 그 달 교재를 데스크에서 받을 수 있는 가장 이른 날 (오늘보다 앞이면 오늘) */
// openDay = 그 달 개강일(모든 반 중 가장 이른 수업일). 2026-12-17 Vella: 불라방 데스크 수령은 개강 일주일 전부터(너무 일찍 오면 교재가 없어요).
// DESK_OPEN에 날짜를 적어 둔 달은 그 날짜가 우선, 개강일을 모르면 제한 없음
export const DESK_DAYS_BEFORE = 7;
export function deskStartDay(cohort: string | null | undefined, openDay?: string | null): string | null {
  const fixed = cohort ? DESK_OPEN[cohort] : undefined;
  if (fixed) return fixed;
  if (!openDay || !/^\d{4}-\d{2}-\d{2}$/.test(openDay)) return null;
  return new Date(Date.parse(`${openDay}T00:00:00Z`) - DESK_DAYS_BEFORE * 86400000).toISOString().slice(0, 10);
}
export function deskMinDay(cohort: string | null | undefined, today: string, openDay?: string | null): string {
  const open = deskStartDay(cohort, openDay);
  return open && open > today ? open : today;
}
/** 학생이 고른 날이 수령 시작일보다 앞이면 수령 시작일로 (예전 신청 보정용 · DB 값은 그대로) */
export function deskDay(cohort: string, pickupDate: string | null | undefined): string | null {
  if (!pickupDate) return null;
  const open = DESK_OPEN[cohort];
  return open && open > pickupDate ? open : pickupDate;
}
export const DESK = "1층 데스크"; // 교재 데스크 수령 장소 (불라방 + 현장 미리 수령, 바꾸면 학생·관리 화면 전체에 반영돼요, 2026-12-28 8층 → 1층)
/** 데스크에서 교재를 받는 신청: 불라방 데스크 수령 + 첫날 못 와서 미리 받는 현장 학생(현장 신청에 수령 날짜가 있음, 2026-12-28 Vella) */
export const isDeskPickup = (a: { kind: Kind; pickup: Pickup; pickup_date?: string | null }) => a.pickup === "classroom" && (a.kind === "online" || !!a.pickup_date);
/** 문자 링크에서 학생이 직접 날짜를 고를 수 있는 신청: 현장 · 입금 대기/납부 완료 · 아직 날짜 없음 (교재 받은 학생은 제외) */
export const canPickEarly = (a: { kind: Kind; pickup: Pickup; status: Status; pickup_date?: string | null }) =>
  a.kind === "onsite" && a.pickup === "classroom" && !a.pickup_date && (a.status === "pending" || a.status === "paid");
/** 문자로 보내는 현장 '교재 미리 받기' 신청 주소 */
export const EARLY_PATH = "/guide/onsite?early=1";
// 특강 현장 신청 보증금 (참여하면 100% 환급)
export const SPECIAL_DEPOSIT = 10000;
export const DEPOSIT_MINUTES = 30; // 신청 후 이 시간(분) 안에 입금이 없으면 자동 취소
export type DepositStatus = "pending" | "paid" | "review" | "cancelled";
export const DEPOSIT_LABEL: Record<DepositStatus, string> = { pending: "입금 대기", paid: "확정", review: "확인 필요", cancelled: "취소" };
// YBM 인강생 교재 주문: 벨라토익 '개념 zip' 1만원 + 배송비 4천원 (택배만)
export const YBM_BOOK_PRICE = 10000;
export const YBM_ORDER_AMOUNT = YBM_BOOK_PRICE + SHIPPING_FEE;
export const YBM_BANK = "NH농협 3021072495381 김지민";
// 벨라토익 슬로건 (2026-12-02 Vella: 현장 수업 스크린에 늘 띄우고 인강 교재에도 붙이는 문구 — 사이트 곳곳에 같은 문장으로)
export const SLOGAN = "우리는 한배를 탔다는 걸 기억하기";
export const SITE_URL = "https://www.vellatoeic.com"; // 학생에게 안내하는 정식 주소 (출석 QR·검색·미리보기에 들어가요, 2026-12-23 새 도메인)
// 옛 주소: 접속하면 새 주소로 영구 이동(308, next.config.ts)하고 /api/ 아래(입금 문자 · 첫토익 성적 · 로그인)는 옛 주소에서도 그대로 받아요
export const OLD_SITE_URL = "https://vellatoeic.vercel.app";
// 로그인 다리 스위치(lib/oauthBridge.ts): 2026-12-23 Vella가 카카오·구글 콘솔에 새 도메인의 돌아오는 주소를 추가해서 껐어요(false = 새 주소에서 바로 로그인).
// 콘솔에서 새 주소 등록이 빠지는 일이 생기면 true로 바꿔 옛 주소(등록된 주소)를 거치게 할 수 있어요. 옛 주소 등록은 콘솔에서 지우지 않기.
export const OAUTH_VIA_OLD = false;

export const KINDS: Record<Kind, { label: string; short: string }> = {
  onsite: { label: "현장 수강생", short: "현장" },
  online: { label: "불라방 수강생", short: "불라방" },
};

// 불라방 수령 방법
export const PICKUPS: Record<Pickup, { label: string; desc: string }> = {
  classroom: { label: `${DESK} 수령`, desc: "직접 방문해서 수령" },
  delivery: { label: "택배 수령", desc: `택배비 ${SHIPPING_FEE.toLocaleString("ko-KR")}원` },
};

export function pickupLabel(kind: Kind, pickup: Pickup, pickupDate?: string | null) {
  if (kind === "onsite" && !pickupDate) return `첫 수업 날 ${CLASSROOM}에서 일괄 지급`;
  return PICKUPS[pickup].label;
}

// 불라방 교재 진행 상태 (현장은 첫 수업 날 일괄 지급이라 따로 없어요)
export function bookStatusLabel(a: { kind: Kind; pickup: Pickup; status: Status; pickup_date?: string | null }) {
  if (a.kind === "onsite" && !isDeskPickup(a)) return "첫날 지급";
  const delivery = a.pickup === "delivery";
  if (a.status === "refunded") return "환불";
  if (a.status === "cancelled") return "취소";
  if (a.status === "pending") return "납부 후 진행";
  if (a.status === "paid") return delivery ? "발송 대기" : "수령 대기";
  return delivery ? "발송 완료" : "수령 완료";
}

export const STATUS_LABEL: Record<Status, string> = {
  pending: "입금 확인 중",
  paid: "납부 완료",
  shipped: "교재 발송 완료",
  refunded: "환불",
  cancelled: "취소",
};

export const INSTAGRAM_URL = "https://www.instagram.com/vella_toeic/";
export const BLOG_URL = "https://blog.naver.com/vella_toeic"; // 관리 화면에서 다른 주소를 저장하면 그 주소를 써요

// discount = 이 신청에 깎아 준 금액 (applications.discount, 후기 이벤트 lib/promo.ts) — 신청을 다시 계산할 때는 꼭 a.discount를 넘겨요
export function calcAmount(books: BookId[], pickup: Pickup, discount: number | null = 0) {
  return Math.max(0, books.length * BOOK_PRICE + (pickup === "delivery" ? SHIPPING_FEE : 0) - (discount ?? 0));
}

export function won(n: number) {
  return n.toLocaleString("ko-KR") + "원";
}

// ── 강의실 ──────────────────────────────────────
export type Part = "rc" | "lc";
export const PARTS: Record<Part, string> = { rc: "RC", lc: "LC" };

// 수강 과목별로 볼 수 있는 강의 파트
// 격일반은 종합반과 같은 강의 영상을 봐요
export const TRACK_PARTS: Record<Track, Part[]> = {
  all: ["rc", "lc"],
  rc: ["rc"],
  lc: ["lc"],
  alt_mw: ["rc", "lc"],
  alt_tt: ["rc", "lc"],
  alt: ["rc", "lc"],
};

// 기수 표기: "2026-10" → "2026년 10월"
export function cohortLabel(c: string) {
  const m = /^(\d{4})-(\d{2})$/.exec(c);
  return m ? `${m[1]}년 ${Number(m[2])}월` : c;
}

export function thisMonthKST() {
  const d = new Date(Date.now() + 9 * 3600 * 1000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

// 유튜브 주소에서 영상 ID만 뽑기 (youtu.be / watch?v= / shorts / live / embed 모두 지원)
export function youtubeId(url: string): string | null {
  const s = url.trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  const m =
    /(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})/.exec(s);
  return m ? m[1] : null;
}

// ── 출석·숙제 스티커 ─────────────────────────────
// 수업 단위: 시작반 / 시작반 격일반 / 문풀반 / 문풀반 격일반 / 속성반 / LC 공통
export type Klass = "start-daily" | "start-alt" | "solve-daily" | "solve-alt" | "intensive-daily" | "lc-common";
export const KLASSES: Record<Klass, string> = {
  "start-daily": "시작반",
  "start-alt": "시작반 격일반",
  "solve-daily": "문풀반",
  "solve-alt": "문풀반 격일반",
  "intensive-daily": "속성반",
  "lc-common": "LC 공통",
};
export function klassOf(a: { course: CourseId; track: Track }): Klass {
  if (a.course === "intensive") return "intensive-daily";
  return `${a.course}-${isAlt(a.track) ? "alt" : "daily"}` as Klass;
}
export function takesSharedLc(a: { course: CourseId; track: Track }) {
  return a.course === "intensive" || a.track !== "rc";
}
export function todayKST() {
  return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}
export function dayLabel(d: string) {
  const [, m, dd] = d.split("-");
  return `${Number(m)}/${Number(dd)}`;
}

// ── 출석 가능 시간 ───────────────────────────────
// 강의실에 붙여 둔 QR은 이 시간에만 출석으로 인정돼요. 시간표가 바뀌면 여기만 고치면 돼요.
// 반마다 오전반·저녁반이 있고, 둘 중 어느 쪽에 와도 출석으로 인정해요.
//
// 요일 제한은 일부러 두지 않았어요. 크게는 월~목이지만 매달 시간표가 바뀌어서,
// 요일을 고정하면 바뀐 달에 수강생 출석이 막혀요. 그래서 매일 열어두고 시간대만 봐요.
export type Slot = { label: string; from: string; to: string; detail: string };

const START_TIME: Slot[] = [
  { label: "오전반", from: "10:00", to: "12:10", detail: "RC 10:00~11:00 · LC 11:10~12:10" },
  { label: "저녁반", from: "19:10", to: "21:20", detail: "LC 19:10~20:10 · RC 20:20~21:20" },
];
const SOLVE_TIME: Slot[] = [
  { label: "오전반", from: "11:10", to: "13:20", detail: "LC 11:10~12:10 · RC 12:20~13:20" },
  { label: "저녁반", from: "18:00", to: "20:10", detail: "RC 18:00~19:00 · LC 19:10~20:10" },
];
// 속성반은 시작반 RC + LC 공통 + 문풀반 RC를 이어서 들어요
const INTENSIVE_TIME: Slot[] = [
  { label: "오전반", from: "10:00", to: "13:20", detail: "시작 RC 10:00 · LC 11:10 · 문풀 RC 12:20" },
  { label: "저녁반", from: "18:00", to: "21:20", detail: "문풀 RC 18:00 · LC 19:10 · 시작 RC 20:20" },
];

// 단과(RC만·LC만) 수업 시간 [오전, 저녁] — YBM 강좌 표기와 같아요. 수강증 자동 확인(lib/receipt)이 이 시간으로 반을 찾아요.
export const SINGLE_TIME: Record<"start" | "solve", Record<"rc" | "lc", [string, string]>> = {
  start: { rc: ["10:00~11:00", "20:20~21:20"], lc: ["11:10~12:10", "19:10~20:10"] },
  solve: { rc: ["12:20~13:20", "18:00~19:00"], lc: ["11:10~12:10", "19:10~20:10"] },
};

// 격일반은 같은 시간에 수업하고 수업 일수만 달라요
export const KLASS_TIME: Record<Klass, Slot[]> = {
  "start-daily": START_TIME,
  "start-alt": START_TIME,
  "solve-daily": SOLVE_TIME,
  "solve-alt": SOLVE_TIME,
  "intensive-daily": INTENSIVE_TIME,
  "lc-common": [
    { label: "오전 공통 LC", from: "11:10", to: "12:10", detail: "시작반·문풀반 공통 수업" },
    { label: "저녁 공통 LC", from: "19:10", to: "20:10", detail: "시작반·문풀반 공통 수업" },
  ],
};

// ── 방학 시간표 (2027-01 Vella가 준 YBM 1·2월 시간표) ──
// 1~2월은 하루 3타임이에요: 오전반 · 오후반 · 저녁반. 저녁반은 시작반만 있어요(문풀반·속성반은 오전·오후).
//   오전 10:00 시작반 RC → 11:10 LC 공통 → 12:20 문풀반 RC
//   오후 14:00 시작반 RC → 15:10 LC 공통 → 16:20 문풀반 RC
//   저녁 18:30 시작반 RC → 19:40 시작반 LC
// 7~8월 시간표는 아직 몰라서 평달로 둬요. 시간표를 받으면 VACATION_MONTHS에 달을 넣고 아래 표를 확인해요.
const VACATION_FROM = "2027-01";
const VACATION_MONTHS = ["01", "02"];
export const isVacation = (cohort?: string | null) => !!cohort && cohort >= VACATION_FROM && VACATION_MONTHS.includes(cohort.slice(5, 7));

type SlotTimes = Partial<Record<TimeSlot, Slot>>;
const VAC_TIME: Record<Klass, SlotTimes> = (() => {
  const start: SlotTimes = {
    am: { label: "오전반", from: "10:00", to: "12:10", detail: "RC 10:00~11:00 · LC 11:10~12:10" },
    af: { label: "오후반", from: "14:00", to: "16:10", detail: "RC 14:00~15:00 · LC 15:10~16:10" },
    pm: { label: "저녁반", from: "18:30", to: "20:40", detail: "RC 18:30~19:30 · LC 19:40~20:40" },
  };
  const solve: SlotTimes = {
    am: { label: "오전반", from: "11:10", to: "13:20", detail: "LC 11:10~12:10 · RC 12:20~13:20" },
    af: { label: "오후반", from: "15:10", to: "17:20", detail: "LC 15:10~16:10 · RC 16:20~17:20" },
  };
  return {
    "start-daily": start,
    "start-alt": start,
    "solve-daily": solve,
    "solve-alt": solve,
    "intensive-daily": {
      am: { label: "오전반", from: "10:00", to: "13:20", detail: "시작 RC 10:00 · LC 11:10 · 문풀 RC 12:20" },
      af: { label: "오후반", from: "14:00", to: "17:20", detail: "시작 RC 14:00 · LC 15:10 · 문풀 RC 16:20" },
    },
    "lc-common": {
      am: { label: "오전 공통 LC", from: "11:10", to: "12:10", detail: "시작반·문풀반 공통 수업" },
      af: { label: "오후 공통 LC", from: "15:10", to: "16:10", detail: "시작반·문풀반 공통 수업" },
      pm: { label: "저녁 LC", from: "19:40", to: "20:40", detail: "시작반 수업" },
    },
  };
})();
const VAC_SINGLE: Record<"start" | "solve", Record<"rc" | "lc", Partial<Record<TimeSlot, string>>>> = {
  start: { rc: { am: "10:00~11:00", af: "14:00~15:00", pm: "18:30~19:30" }, lc: { am: "11:10~12:10", af: "15:10~16:10", pm: "19:40~20:40" } },
  solve: { rc: { am: "12:20~13:20", af: "16:20~17:20" }, lc: { am: "11:10~12:10", af: "15:10~16:10" } },
};

// 수강 시간 (신청서에서 고르는 시간대). 오후반은 방학 시간표 달에만 있어요.
export const TIME_SLOTS: Record<TimeSlot, string> = { am: "오전반", af: "오후반", pm: "저녁반" };
export const SLOT_ORDER: TimeSlot[] = ["am", "af", "pm"];
export const isTimeSlot = (v: string): v is TimeSlot => v === "am" || v === "af" || v === "pm";
// 시간대 아이콘 (components/Icon 이름)
export const slotIcon = (slot: TimeSlot | null | undefined) => (slot === "am" ? "sun" : slot === "af" ? "noon" : slot === "pm" ? "moon" : "clock");

// 그 달 그 반의 시간대별 수업 시간 (기수를 안 주면 평달). 시간이 필요한 곳은 KLASS_TIME을 직접 쓰지 말고 이 함수를 써요.
export function klassTimes(cohort: string | null | undefined, klass: Klass): SlotTimes {
  if (isVacation(cohort)) return VAC_TIME[klass];
  const [am, pm] = KLASS_TIME[klass];
  return { am, pm };
}
// 그 달 단과(RC만·LC만) 수업 시간
export function singleTimes(cohort: string | null | undefined, course: "start" | "solve", part: "rc" | "lc"): Partial<Record<TimeSlot, string>> {
  if (isVacation(cohort)) return VAC_SINGLE[course][part];
  const [am, pm] = SINGLE_TIME[course][part];
  return { am, pm };
}
const isSingle = (a: { course: CourseId; track: Track }): a is { course: "start" | "solve"; track: "rc" | "lc" } => (a.track === "rc" || a.track === "lc") && a.course !== "intensive";
// 그 달 그 반·과정에서 고를 수 있는 시간대 (평달: 오전·저녁 / 방학: 시작반 오전·오후·저녁, 문풀반·속성반 오전·오후)
export function slotsFor(cohort: string | null | undefined, a: { course: CourseId; track: Track }): TimeSlot[] {
  const t = isSingle(a) ? singleTimes(cohort, a.course, a.track) : klassTimes(cohort, klassOf(a));
  return SLOT_ORDER.filter((s) => !!t[s]);
}
// 그 달에 하나라도 수업이 있는 시간대 (관리 화면 묶음·탭용)
export const cohortSlots = (cohort?: string | null): TimeSlot[] => (isVacation(cohort) ? SLOT_ORDER : ["am", "pm"]);
// 예: "10:00~12:10" (그 달 그 반에 없는 시간대면 빈 글자)
export function timeRange(a: { cohort?: string | null; course: CourseId; track: Track }, slot: TimeSlot): string {
  const cohort = a.cohort;
  if (isSingle(a)) return singleTimes(cohort, a.course, a.track)[slot] ?? "";
  const s = klassTimes(cohort, klassOf(a))[slot];
  return s ? `${s.from}~${s.to}` : "";
}
// 예: "시작반 주 4일(종합반) · 오전반"
export function klassLabel(a: { course: CourseId; track: Track; slot: TimeSlot | null }) {
  return `${COURSES[a.course].label} ${TRACKS[a.track]}${a.slot ? ` · ${TIME_SLOTS[a.slot]}` : ""}`;
}

// 관리 화면 시간대 표시: "오전반" · "저녁반" · "시간 미정" (아이콘은 화면에서 components/SlotTag로)
export const slotTag = (slot: TimeSlot | null | undefined) => (slot ? TIME_SLOTS[slot] : "시간 미정");
// 예: "시작반 주 4일(종합반) · 오전반" (관리 화면에서 반 옆에 시간대를 항상 같이)
export const classSlotLabel = (a: { course: CourseId; track: Track; slot: TimeSlot | null }) => `${COURSES[a.course].label} ${TRACKS[a.track]} · ${slotTag(a.slot)}`;
// 관리 명단에서 반 안 과정 순서: 종합 → 격일 월수 → 격일 화목 → 단과
export const TRACK_ORDER: Track[] = ["all", "alt_mw", "alt_tt", "alt", "rc", "lc"];

// 예: "오전반 10:00~12:10"
// RC·LC 단과는 그 과목 수업 시간만 (2026-12-01: 단과 수강증 확인 창에 종합반 시간 18:00~20:10이 떠서 학생이 '수강증과 다르다'고 계속 다시 올렸어요)
export function slotLabel(a: { cohort?: string | null; course: CourseId; track: Track }, slot: TimeSlot) {
  return `${TIME_SLOTS[slot]} ${timeRange(a, slot)}`.trim();
}

// 첫 수업 미션 개수 (lib/mission.ts MISSION_STEPS와 같아요): 소개 · 블로그 서로이웃 · 인스타 팔로우
export const MISSION_TOTAL = 3;
// 2027-01 수업부터 네 번째 미션 '단톡방 들어가기' (2026-12-08 Vella: 단톡방에 안 들어온 학생이 많아서). 단톡방은 달마다 새 방이라 그 달 방에 들어가야 완료예요.
export const MISSION_CHAT_FROM = "2027-01";
// 단톡방 링크·코드는 학원이 문자로 보내서 사이트에서는 안내하지 않아요 (2026-12-31 Vella). 다시 넣으려면 true: 미션·첫 화면·준비 카드·기본 설정 칸이 함께 돌아와요.
export const CHAT_ON_SITE: boolean = false;
export const missionHasChat = (cohort: string) => CHAT_ON_SITE && cohort >= MISSION_CHAT_FROM;
export const missionTotal = (cohort: string) => MISSION_TOTAL + (missionHasChat(cohort) ? 1 : 0);
// 2027-01 수업부터 첫 수업 미션은 매달 새로 열려요 (2026-12-14 Vella): 그 달 개강일에 모든 반이 한꺼번에, 소개는 매달 다시 저장(지난 내용은 채워 둠), 블로그·인스타는 이어받고, 단톡방은 그 달 방.
export const missionMonthly = (cohort: string) => cohort >= MISSION_CHAT_FROM;
// 소개 칸 '벨라토익을 어떻게 알고 왔나요?' 선택지 (필수 · 여러 개 · 기타는 한 줄 쓰기)
export const HEARD_FROM = ["인스타그램", "네이버 블로그", "유튜브", "네이버·구글 검색", "YBM 학원 홈페이지·상담", "친구·지인 추천", "전에 벨라토익을 들었어요 (재수강)", "YBM 인강", "벨라토익 특강"] as const;
export const HEARD_ETC = "기타";

// 처음 연결 화면의 '전에 이름+비밀번호로 신청했어요' 칸을 열어 두는 마지막 날 (2026-11-30 Vella: 이번 주까지 = 12/6). 날짜를 늦추면 다시 열려요.
// 2026-12-23: 도메인 이사로 로그인이 풀린 미연결 학생 1명 때문에 잠깐 다시 열었다가, 연결을 마쳐 같은 날 다시 닫았어요(Vella: 카카오·구글로 완전 통합 · 다른 학생에게 이 칸이 보이지 않게).
// 12월·1월 수강생은 모두 연결돼 있어요. 연결 안 된 예전 학생이 돌아오면 날짜를 잠깐 늦추면 돼요.
export const PIN_LINK_UNTIL = "2026-12-22";
