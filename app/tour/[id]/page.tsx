import Link from "next/link";
import { notFound } from "next/navigation";
import PlaceArt from "../PlaceArt";
import { Cloud, Tree } from "../TourArt";
import { PLACES } from "../places";
import Visit from "./Visit";
import CenterBuilding from "./CenterBuilding";
import { listFeaturedStudyPhotos } from "@/lib/db";
import { safe } from "@/lib/safe";
import Room from "./Room";
import { pageMeta } from "@/lib/seo";
import { TOUR_OPEN } from "@/lib/tourOpen";
import "../tour.css";

// 건물 전용 화면 (2026-12-03 Vella: 지도에서 건물을 누르면 창이 아니라 그 건물 화면으로 들어가요 · 건물마다 주소가 따로 있어 인스타 등에 바로 걸 수 있어요)
// 위: [지도로 돌아가기] + 건물 그림 무대 / 아래: 소개 + 번호가 붙은 '들어가 볼 곳' + 이전·다음 건물. 아직 시범 화면이라 검색에는 안 나와요.
export const revalidate = 3600; // 스터디 사진 주소(하루짜리)가 끊기지 않게 한 시간마다 다시 그려요
export function generateStaticParams() { return PLACES.map((p) => ({ id: p.id })); }
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = PLACES.find((x) => x.id === id);
  const title = p ? `${p.name} | 벨라토익 둘러보기` : "벨라토익 둘러보기", description = p ? `부산 서면 토익 벨라토익 둘러보기 · ${p.title}` : undefined;
  // 도입 스위치(lib/tourOpen.ts)를 켜기 전에는 검색에 안 나와요
  return TOUR_OPEN && p && description ? pageMeta(title, description, `/tour/${p.id}`) : { title, description, robots: { index: false } };
}

export default async function TourPlacePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ look?: string }> }) {
  const { id } = await params;
  const tone = (await searchParams).look !== "1"; // 기본 = 하늘색 · 흰색 (?look=1 = 예전 수채, 지도에서 이어져요)
  const q = tone ? "" : "?look=1";
  const i = PLACES.findIndex((x) => x.id === id);
  if (i < 0) notFound();
  // YBM 서면센터: 건물 안 '스터디 현장' 층에 보여줄 스터디 인증 사진(쌤이 고른 것만)
  const studyPhotos = id === "center" ? await safe("tour.studyPhotos", () => listFeaturedStudyPhotos(8), []) : [];
  const p = PLACES[i], prev = PLACES[(i + PLACES.length - 1) % PLACES.length], next = PLACES[(i + 1) % PLACES.length];
  return (
    <div className="tour-wrap">
      <Visit id={p.id} />
      <div className={`tour tour-room${tone ? " tone-blue" : ""}`}>
        <Link href={`/tour${q}`} className="tour-back"><span aria-hidden="true">←</span> 지도로 돌아가기</Link>
        <div className="tour-room-grid">
          <div className="tour-stage">
            <Cloud className="tour-cloud c1" /><Cloud className="tour-cloud c2" />
            <Tree className="tour-tree s1" /><Tree className="tour-tree s2" />
            {/* 들어온 건물은 다녀온 곳이라 원래 색 그림으로 (지도에서도 색이 입혀져요) */}
            <div className="tour-stage-art"><PlaceArt id={p.id} eager /></div>
            <span className="tour-stage-name">{p.name}</span>
          </div>
          {id === "center" ? (
            <div className="tour-room-body">
              <p className="tour-kicker">{p.tag}</p>
              <h1>YBM 서면센터에 오신 걸 환영해요</h1>
              <CenterBuilding place={p} photos={studyPhotos} tone={tone} />
            </div>
          ) : (
          <div className="tour-room-body">
            <p className="tour-kicker">{p.tag}</p>
            <h1>{p.title}</h1>
            <ul className="tour-lines">{p.lines.map((l) => <li key={l}>{l}</li>)}</ul>
            <Room place={p} tone={tone} />
            <p className="tour-things-title">여기서 할 수 있는 것</p>
            <div className="tour-things">
              {p.links.map((l, n) => (
                <a key={l.href + l.label} href={l.href} className={`tour-thing${l.main ? " main" : ""}`} {...(l.out ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                  <span className="n">{n + 1}</span><b>{l.label}</b><i aria-hidden="true">{l.out ? "↗" : "›"}</i>
                </a>
              ))}
            </div>
          </div>
          )}
        </div>
        <nav className="tour-nextprev" aria-label="다른 건물">
          <Link href={`/tour/${prev.id}${q}`}><small>← 이전 건물</small><b>{prev.name}</b></Link>
          <Link href={`/tour/${next.id}${q}`}><small>다음 건물 →</small><b>{next.name}</b></Link>
        </nav>
      </div>
    </div>
  );
}
