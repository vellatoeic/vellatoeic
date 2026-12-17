// 건물 안 방 그림 + 누르는 물건 (2026-12-07 Vella: 나머지 방도 준비)
// YBM 서면센터는 층이 있어 따로(CenterBuilding). 나머지 건물은 방 그림 한 장 + 그림 속 물건(점)을 눌러요.
// 그림이 오면: ① public/img/tour/room-{id}.webp(수채) + public/img/tour/blue/room-{id}.webp(하늘색 · 흰색) 넣기 ② 아래 ROOM_PICS에 크기 등록 ③ 점 자리(x · y, 그림 안 %)를 그림에 맞춰 고치기.
// 그림이 등록되지 않은 건물은 지금처럼 소개 + 버튼만 보여요.
// x · y = 점 자리(물건 위), lx · ly = 이름표 자리(그림 안 %, 가운데 기준). 이름표는 물건을 가리지 않게 옆 빈 벽 · 바닥에 둬요 (2026-12-07 Vella)
export type RoomHot = { label: string; link: number; x: number; y: number; lx: number; ly: number; radio?: boolean }; // link = places.ts 그 건물 links의 순서(0부터), radio = 라디오 카드 links의 순서
// 스터디 방 화이트보드에 붙이는 엽서 수 (서버 화면과 브라우저 쪽 StudyBoard가 함께 써요 — 'use client' 파일에서 숫자를 내보내면 서버에서는 숫자로 읽히지 않아요)
export const BOARD_MAX = 6;
export type RoomPlan = { alt: string; things: string; hots: RoomHot[] }; // things = 그림에 꼭 들어가야 하는 물건 (그림 부탁할 때 쓰는 메모)

export const ROOM_PLANS: Record<string, RoomPlan> = {
  live: { alt: "불라방 수강생의 책상", things: "노트북(라이브 화면) · 택배 상자(교재)", hots: [{ label: "불라방 수강 신청", link: 0, x: 41, y: 53, lx: 41, ly: 41 }, { label: "교재 신청", link: 1, x: 91, y: 90, lx: 71, ly: 94 }] },
  online: { alt: "인강을 듣는 방", things: "큰 모니터(인강 화면) · 책장 위 교재", hots: [{ label: "인강 수강 신청", link: 0, x: 45, y: 34, lx: 46, ly: 23 }, { label: "교재 주문", link: 1, x: 82, y: 16, lx: 82, ly: 8 }] },
  plaza: { alt: "성적표가 걸린 전시실", things: "벽에 걸린 성적표 액자 · 트로피 진열대 · 방명록 대신 후기 게시판 · 사진 앨범", hots: [{ label: "성적 인증 · 후기", link: 0, x: 88, y: 43, lx: 85, ly: 30 }, { label: "인스타 성적표", link: 1, x: 50, y: 18, lx: 50, ly: 9 }, { label: "찐후기", link: 2, x: 47, y: 70, lx: 47, ly: 57 }, { label: "수강생 기록", link: 3, x: 18, y: 37, lx: 13, ly: 57 }] },
  finder: { alt: "반 찾기 안내 데스크", things: "안내 데스크 위 갈림길 표지판(시작반 · 문풀반 · 속성반) · 물음표 안내판", hots: [{ label: "나에게 맞는 반 찾기", link: 0, x: 48, y: 25, lx: 44, ly: 49 }, { label: "자주 묻는 질문", link: 1, x: 84, y: 28, lx: 84, ly: 53 }] },
  theater: { alt: "특강이 열리는 무대", things: "무대와 스크린 · 객석 · 입구 매표소", hots: [{ label: "특강 신청", link: 0, x: 56, y: 48, lx: 56, ly: 66 }] },
  exam: { alt: "토익 접수 창구", things: "접수 창구 · 벽에 걸린 시험 달력", hots: [{ label: "토익 시험 접수", link: 0, x: 45, y: 30, lx: 52, ly: 63 }] },
  teacher: { alt: "Vella쌤의 방", things: "책상 위 액자(소개) · 휴대폰(인스타) · 카메라(유튜브) · 노트북(블로그) · 스탠드 조명(플레이리스트)", hots: [{ label: "Vella쌤 소개", link: 0, x: 24, y: 60, lx: 22, ly: 82 }, { label: "인스타그램", link: 1, x: 43, y: 79, lx: 43, ly: 90 }, { label: "유튜브", link: 2, x: 76, y: 26, lx: 76, ly: 14 }, { label: "블로그", link: 3, x: 88, y: 52, lx: 90, ly: 36 }, { label: "플레이리스트", link: 0, radio: true, x: 9, y: 42, lx: 12, ly: 71 }] },
};

// 방 그림 파일이 준비된 건물만 여기에 적어요 (가로 · 세로 px, ver = 그림을 바꾸면 올려요). 비어 있으면 방 그림 칸이 안 보여요.
// 2026-12-07 Vella가 만든 수채 그림 한 장(방 7칸)을 칸별로 자른 것 (원본: Downloads 'ChatGPT Image 2026년 12월 7일 오후 02_30_36.png', 하늘색본은 밝기만 남겨 진한 파랑 → 흰색으로 바꾼 사본)
export const ROOM_PICS: Record<string, { w: number; h: number; ver: number }> = {
  live: { w: 760, h: 772, ver: 1 }, online: { w: 648, h: 772, ver: 1 }, plaza: { w: 740, h: 772, ver: 1 }, finder: { w: 688, h: 772, ver: 1 },
  theater: { w: 1084, h: 750, ver: 1 }, exam: { w: 942, h: 750, ver: 1 }, teacher: { w: 926, h: 750, ver: 1 },
};
