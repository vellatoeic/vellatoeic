import { CenterArt, ExamArt, FinderArt, LiveArt, OnlineArt, PlazaArt, TeacherArt, TheaterArt } from "./TourArt";

const ART: Record<string, () => React.ReactNode> = { center: CenterArt, live: LiveArt, online: OnlineArt, plaza: PlazaArt, finder: FinderArt, theater: TheaterArt, teacher: TeacherArt, exam: ExamArt };
// 건물 그림 (2026-12-02 Vella가 만든 수채 스티커 그림, public/img/tour/*.webp · 투명 배경 · 가로 560px). 토익 접수처는 2026-12-04에 받은 그림(검은 배경을 지우고 간판을 'TOEIC 접수'로). 그림 파일이 없을 때만 직접 그린 SVG(ART)를 써요.
const IMG: Record<string, { w: number; h: number }> = {
  center: { w: 430, h: 560 }, online: { w: 560, h: 389 }, finder: { w: 445, h: 560 }, plaza: { w: 560, h: 502 },
  teacher: { w: 536, h: 560 }, live: { w: 546, h: 560 }, theater: { w: 560, h: 540 }, exam: { w: 560, h: 494 },
};
const IMG_VER = 5; // 그림 파일을 바꾸면 숫자를 올려요 (브라우저가 예전 그림을 기억하지 않게)

// tone = 색을 입히기 전 그림(하늘색 · 흰색 한 계열, public/img/tour/blue/). over = 다녀온 건물: 그 위에 원래 색 그림을 겹쳐 서서히 나타나요
export default function PlaceArt({ id, eager = false, drawn = false, tone = false, over = false }: { id: string; eager?: boolean; drawn?: boolean; tone?: boolean; over?: boolean }) {
  const img = drawn ? undefined : IMG[id]; // drawn = 비교용: 직접 그린 SVG 버전 (/tour?v=1)
  // tone = 색을 입히기 전 그림(하늘색 · 흰색, blue/) — 휴대폰 · 컴퓨터 모두 (2026-12-08 Vella: 컴퓨터에서도 다녀온 건물만 색을 입혀요)
  // eslint-disable-next-line @next/next/no-img-element
  if (img) return <img src={`/img/tour/${tone ? "blue/" : ""}${id}.webp?v=${IMG_VER}`} alt="" width={img.w} height={img.h} className={`tour-img${over ? " over" : ""}`} loading={eager ? "eager" : "lazy"} decoding="async" draggable={false} />;
  const Art = ART[id];
  return Art ? <Art /> : null;
}
