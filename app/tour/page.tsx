import { CLASSROOM, INSTAGRAM_URL, BLOG_URL } from "@/lib/config";
import TourMap, { type TourPlace } from "./TourMap";
import "./tour.css";

// 벨라토익 마을 둘러보기 (시범 화면, 2026-12-02 Vella): 처음 온 방문자·비수강생용 홍보 화면이자 인스타 소개글 링크 모음 대신.
// 아직 메뉴에 걸지 않았고 검색에도 안 나와요(noindex). 확인 뒤 첫 화면 '둘러보기' 탭으로 넣을 예정.
export const metadata = { title: "벨라토익 마을 둘러보기 · vella_toeic", description: "부산 서면 토익 벨라토익. 현장 수업 · 불라방 · 인강을 지도에서 둘러보세요.", robots: { index: false } };

const YBM = "https://www.ybmedu.com/seomyon/vellatoeic";
const YBM_ONLINE = "https://www.ybmedu.com/seomyon/vellatoeic?fireYn=1";
const YOUTUBE = "https://www.youtube.com/@vella_toeic";
const TOEIC_EXAM = "https://exam.toeic.co.kr/"; // 토익 공식 사이트 (시험 일정 · 접수)

const PLACES: TourPlace[] = [
  {
    id: "center", name: "YBM 서면센터", tag: "현장 수업", title: "강의실에서 함께 듣는 현장 수업",
    lines: [`YBM어학원 부산 서면센터 ${CLASSROOM}에서 수업해요.`, "주 4회 · 4주 16회, 오전반과 저녁반이 있어요.", "학원에 자습 공간이 있어서 수업 전후로 공부할 수 있어요.", "교재는 첫 수업 날 강의실에서 받아요."],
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
    links: [{ label: "인강 교재 주문", href: "/ybm", main: true }],
  },
  {
    id: "plaza", name: "명예의 광장", tag: "성적 인증 · 후기", title: "먼저 다녀간 수강생들의 기록",
    lines: ["실제 수강생의 성적 인증과 후기를 모았어요.", "목표 점수를 넘긴 이야기를 확인해 보세요."],
    links: [{ label: "성적 인증 · 후기 보기", href: "/?home=1#proof", main: true }, { label: "수강생 찐후기", href: "https://m.blog.naver.com/vella_toeic/223736372852", out: true }, { label: "수강생 기록", href: "https://blog.naver.com/vella_toeic/223359543948", out: true }],
  },
  {
    id: "finder", name: "반 찾기 안내소", tag: "나에게 맞는 반", title: "3문제로 나에게 맞는 반 찾기",
    lines: ["시작반은 650+, 문풀반은 750+ 목표예요.", "한 달에 두 반을 함께 듣는 속성반도 있어요.", "몇 가지만 고르면 맞는 반을 알려 드려요."],
    links: [{ label: "나에게 맞는 반 찾기", href: "/?home=1#finder", main: true }, { label: "자주 묻는 질문", href: "/faq" }],
  },
  {
    id: "theater", name: "특강 극장", tag: "누구나 현장 특강", title: "수강생이 아니어도 들을 수 있는 특강",
    lines: ["매달 두 번, 토요일에 특강이 열려요.", `현장(${CLASSROOM}) 특강은 누구나 신청할 수 있어요.`],
    links: [{ label: "특강 신청하기", href: "/special?guest=1", main: true }],
  },
  {
    id: "exam", name: "토익 접수처", tag: "시험 접수 바로가기", title: "토익 시험, 여기서 바로 접수해요",
    lines: ["토익 공식 사이트에서 시험 일정을 보고 접수해요.", "수업을 시작할 때 시험 날짜를 먼저 정해 두면 좋아요."],
    links: [{ label: "토익 시험 접수하러 가기", href: TOEIC_EXAM, out: true, main: true }],
  },
  {
    id: "teacher", name: "벨라쌤 집", tag: "소개 · SNS", title: "토익의 시작, 벨라쌤을 소개해요",
    lines: ["필요한 것만 제대로 공부하는 한 달 16회 수업이에요.", "수업 소식은 인스타와 블로그에 올라와요."],
    links: [{ label: "벨라쌤 소개 보기", href: "/?home=1#teacher", main: true }, { label: "인스타그램", href: INSTAGRAM_URL, out: true }, { label: "유튜브", href: YOUTUBE, out: true }, { label: "블로그", href: BLOG_URL, out: true }],
  },
];

// ?v=1 = 비교용: ChatGPT 그림을 넣기 전, 직접 그린 그림 버전
export default async function TourPage({ searchParams }: { searchParams: Promise<{ v?: string }> }) {
  const drawn = (await searchParams).v === "1";
  return (
    <div className="tour-wrap">
      <header className="tour tour-head">
        <span className="k">처음 오셨나요?</span>
        <h1>벨라토익 마을 둘러보기</h1>
        <p>궁금한 건물을 눌러 보세요. 수업 방법부터 후기까지 한눈에 볼 수 있어요.</p>
      </header>
      {drawn && <p className="tour" style={{ textAlign: "center", fontSize: ".85rem", color: "#4c7189" }}>비교용 화면이에요 · 직접 그린 그림 버전 · <a href="/tour" style={{ textDecoration: "underline", fontWeight: 700 }}>수채 그림 버전 보기</a></p>}
      <TourMap places={PLACES} drawn={drawn} />
    </div>
  );
}
