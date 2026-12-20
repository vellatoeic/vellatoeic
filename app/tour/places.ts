import { CLASSROOM, INSTAGRAM_URL, BLOG_URL } from "@/lib/config";

// 둘러보기 장소 (지도 /tour · 건물 화면 /tour/[id] 가 함께 써요). 건물을 누르면 그 건물 전용 화면으로 들어가요 (2026-12-03 Vella).
export type TourLink = { label: string; href: string; out?: boolean; main?: boolean };
// radio = 라디오 느낌 카드 (2026-12-08 Vella: 수업 시간에 트는 음악을 묻는 학생이 많아 플레이리스트 공유 · 신규생 · 비수강생과 취향을 나누는 소통 창구 — 수강생 화면(강의실)에는 넣지 않아요)
export type TourPlace = { id: string; name: string; tag: string; title: string; lines: string[]; links: TourLink[]; radio?: { title: string; text: string; links: TourLink[] } };

const YBM = "https://www.ybmedu.com/seomyon/vellatoeic";
const YBM_ONLINE = "https://www.ybmedu.com/seomyon/vellatoeic?fireYn=1";
// 수강 신청(YBM 서면 등록 페이지): 환영 인사 · 지도 위 · 건물 화면 아래의 신청 버튼이 함께 써요
export const SIGNUP = { onsite: YBM, live: YBM_ONLINE };
const YOUTUBE = "https://www.youtube.com/@vella_toeic";
const YBM_LECTURE = "https://toeic.ybmclass.com/toeic/toeic_teacher_detail_v2.asp?tchr_no=278"; // YBM 인강 벨라쌤 강좌 (2026-12-04 Vella)
const PLAYLIST = "https://youtube.com/playlist?list=PLwnFC5mkHgK0SKn9B9ZhIhWMaeQYExn9H"; // 수업 시간에 트는 음악 (유튜브 DAWNTABLE PLAYLIST)
const RADIO_CHANNEL = "https://www.youtube.com/@vanilllaweekend"; // 유튜브 vanillaweekend 채널
const TOEIC_EXAM = "https://exam.toeic.co.kr/"; // 토익 공식 사이트 (시험 일정 · 접수)

export const PLACES: TourPlace[] = [
  {
    id: "center", name: "YBM 서면센터", tag: "현장 수업", title: "강의실에서 함께 듣는 현장 수업",
    lines: [`YBM어학원 부산 서면센터 ${CLASSROOM}에서 수업해요.`, "주 4회 · 4주 16회, 오전반과 저녁반이 있어요.", "교재는 첫 수업 날 강의실에서 받아요."],
    links: [{ label: "현장 수강 신청", href: YBM, out: true, main: true }, { label: "수업 시간표 보기", href: "/?home=1#courses" }, { label: "등록했어요 · 현장 교재 신청", href: "/guide/onsite" }],
  },
  {
    id: "live", name: "vella_toeic 불라방", tag: "실시간 온라인", title: "현장 수업을 그대로, 집에서 라이브로",
    lines: ["현장 수업을 실시간으로 함께 들어요.", "지난 수업은 강의실에서 다시 볼 수 있어요.", "교재는 택배 또는 데스크에서 받아요."],
    links: [{ label: "불라방 수강 신청", href: YBM_ONLINE, out: true, main: true }, { label: "등록했어요 · 불라방 교재 신청", href: "/guide/online" }],
  },
  {
    id: "online", name: "YBM 인강", tag: "내 시간에 맞춰", title: "원하는 시간에 듣는 YBM 인강",
    lines: ["YBM 인강으로 벨라토익 강의를 들어요.", "인강 교재는 이 홈페이지에서 주문해요."],
    links: [{ label: "YBM 인강 수강 신청", href: YBM_LECTURE, out: true, main: true }, { label: "인강 교재 주문", href: "/ybm" }],
  },
  {
    id: "plaza", name: "명예의 광장", tag: "성적 인증 · 후기", title: "먼저 다녀간 수강생들의 기록",
    lines: ["실제 수강생의 성적 인증과 후기를 모았어요.", "인스타그램에도 수강생 성적표가 올라와요."],
    links: [{ label: "성적 인증 · 후기 보기", href: "/?home=1#proof", main: true }, { label: "인스타그램 성적표 보기", href: INSTAGRAM_URL, out: true }, { label: "수강생 찐후기", href: "https://m.blog.naver.com/vella_toeic/223736372852", out: true }, { label: "수강생 기록", href: "https://blog.naver.com/vella_toeic/223359543948", out: true }],
  },
  {
    id: "finder", name: "반 찾기 안내소", tag: "나에게 맞는 반", title: "3문제로 나에게 맞는 반 찾기",
    lines: ["시작반 · 문풀반 · 속성반, 세 가지 반이 있어요.", "속성반은 한 달에 시작반과 문풀반을 함께 들어요.", "몇 가지만 고르면 맞는 반을 알려 드려요."],
    links: [{ label: "나에게 맞는 반 찾기", href: "/?home=1#finder", main: true }, { label: "자주 묻는 질문", href: "/faq" }],
  },
  {
    id: "theater", name: "특강", tag: "누구나 현장 특강", title: "수강생이 아니어도 들을 수 있는 특강",
    lines: ["매달 두 번, 토요일에 특강이 열려요.", `현장(${CLASSROOM}) 특강은 누구나 신청할 수 있어요.`],
    links: [{ label: "특강 신청하기", href: "/special?guest=1", main: true }],
  },
  {
    id: "exam", name: "토익 접수처", tag: "시험 접수 바로가기", title: "토익 시험, 여기서 바로 접수해요",
    lines: ["토익 공식 사이트에서 시험 일정을 보고 접수해요.", "수업을 시작할 때 시험 날짜를 먼저 정해 두면 좋아요."],
    links: [{ label: "토익 시험 접수하러 가기", href: TOEIC_EXAM, out: true, main: true }],
  },
  {
    id: "teacher", name: "vella_toeic", tag: "소개 · SNS", title: "토익의 시작, Vella쌤을 소개해요",
    lines: ["필요한 것만 제대로 공부하는 한 달 16회 수업이에요.", "수업 소식은 인스타와 블로그에 올라와요."],
    links: [{ label: "Vella쌤 소개 보기", href: "/?home=1#teacher", main: true }, { label: "인스타그램", href: INSTAGRAM_URL, out: true }, { label: "유튜브", href: YOUTUBE, out: true }, { label: "블로그", href: BLOG_URL, out: true }],
    radio: { title: "오늘의 선곡", // 2026-12-08 Vella: '벨라쌤 라디오'라는 이름은 별로 → 제목 '오늘의 선곡', 아래 두 버튼은 유튜브 이름 그대로
      text: "수업 시간에 흐르던 그 음악, 여기서 같이 들어요.", links: [{ label: "DAWNTABLE PLAYLIST", href: PLAYLIST, out: true, main: true }, { label: "vanillaweekend", href: RADIO_CHANNEL, out: true }] },
  },
];
