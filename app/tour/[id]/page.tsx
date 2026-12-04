import Link from "next/link";
import { notFound } from "next/navigation";
import PlaceArt from "../PlaceArt";
import { Cloud, Tree } from "../TourArt";
import { PLACES } from "../places";
import Visit from "./Visit";
import { listFeaturedStudyPhotos } from "@/lib/db";
import { safe } from "@/lib/safe";
import "../tour.css";

// 건물 전용 화면 (2026-12-03 Vella: 지도에서 건물을 누르면 창이 아니라 그 건물 화면으로 들어가요 · 건물마다 주소가 따로 있어 인스타 등에 바로 걸 수 있어요)
// 위: [지도로 돌아가기] + 건물 그림 무대 / 아래: 소개 + 번호가 붙은 '들어가 볼 곳' + 이전·다음 건물. 아직 시범 화면이라 검색에는 안 나와요.
export const revalidate = 3600; // 스터디 사진 주소(하루짜리)가 끊기지 않게 한 시간마다 다시 그려요
export function generateStaticParams() { return PLACES.map((p) => ({ id: p.id })); }
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = PLACES.find((x) => x.id === id);
  return { title: p ? `${p.name} · 벨라토익 둘러보기` : "벨라토익 둘러보기", description: p?.title, robots: { index: false } };
}

export default async function TourPlacePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const i = PLACES.findIndex((x) => x.id === id);
  if (i < 0) notFound();
  // YBM 서면센터: 자습 공간 · 스터디 안내 + 수강생이 올린 스터디 인증 사진(동의 + 쌤이 고른 것만)
  const studyPhotos = id === "center" ? await safe("tour.studyPhotos", () => listFeaturedStudyPhotos(8), []) : [];
  const p = PLACES[i], prev = PLACES[(i + PLACES.length - 1) % PLACES.length], next = PLACES[(i + 1) % PLACES.length];
  return (
    <div className="tour-wrap">
      <Visit id={p.id} />
      <div className="tour tour-room">
        <Link href="/tour" className="tour-back"><span aria-hidden="true">←</span> 지도로 돌아가기</Link>
        <div className="tour-room-grid">
          <div className="tour-stage">
            <Cloud className="tour-cloud c1" /><Cloud className="tour-cloud c2" />
            <Tree className="tour-tree s1" /><Tree className="tour-tree s2" />
            <div className="tour-stage-art"><PlaceArt id={p.id} eager /></div>
            <span className="tour-stage-name">{p.name}</span>
          </div>
          <div className="tour-room-body">
            <p className="tour-kicker">{p.tag}</p>
            <h1>{p.title}</h1>
            <ul className="tour-lines">{p.lines.map((l) => <li key={l}>{l}</li>)}</ul>
            <p className="tour-things-title">여기서 할 수 있는 것</p>
            <div className="tour-things">
              {p.links.map((l, n) => (
                <a key={l.href + l.label} href={l.href} className={`tour-thing${l.main ? " main" : ""}`} {...(l.out ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                  <span className="n">{n + 1}</span><b>{l.label}</b><i aria-hidden="true">{l.out ? "↗" : "›"}</i>
                </a>
              ))}
            </div>
          </div>
        </div>
        {id === "center" && (
          <section className="tour-study">
            <span className="tour-kicker">자습 공간 · 스터디</span>
            <h2>수업 전후로 함께 공부해요</h2>
            <ul className="tour-lines">
              <li>학원에 자습 공간이 있어서 수업 전후로 공부할 수 있어요.</li>
              <li>문풀반은 수업 전에 조별 스터디를 하고, 홈페이지에 스터디 인증을 남겨요.</li>
            </ul>
            {studyPhotos.length > 0 && (
              <>
                <p className="tour-things-title">수강생 스터디 인증</p>
                <div className="tour-study-grid">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {studyPhotos.map((url, n) => <img key={url} src={url} alt={`수강생 스터디 인증 사진 ${n + 1}`} loading="lazy" decoding="async" />)}
                </div>
              </>
            )}
          </section>
        )}
        <nav className="tour-nextprev" aria-label="다른 건물">
          <Link href={`/tour/${prev.id}`}><small>← 이전 건물</small><b>{prev.name}</b></Link>
          <Link href={`/tour/${next.id}`}><small>다음 건물 →</small><b>{next.name}</b></Link>
        </nav>
      </div>
    </div>
  );
}
