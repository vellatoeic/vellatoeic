import { CLASSROOM } from "@/lib/config";
import type { TourPlace } from "../places";
import StudyBoard from "./StudyBoard";
import Photos from "./Photos";

// YBM 서면센터 건물 안 (2026-12-04 Vella: 건물을 누르면 학원에 들어가는 느낌으로 — 층을 누르면 그 방이 열려요)
// 위에서부터: 8층 벨라쌤 강의실(수업 소개) → 스터디 현장(쌤이 고른 스터디 인증 사진) → 자습실. 맨 아래는 1층 입구(수강 신청).
// 층 번호는 강의실(8층)만 실제 층이고, 나머지는 이름으로만 적어요.
// 방 안 그림 (2026-12-04 Vella가 만든 수채 그림 한 장을 세 칸으로 자른 것: public/img/tour/room-{class·study·self}.webp)
// 층 줄에는 작은 창문처럼(thumb), 방을 열면 맨 위에 크게.
const ROOM = { class: { w: 1100, h: 441, alt: "강의실" }, study: { w: 826, h: 461, alt: "스터디룸" }, self: { w: 826, h: 461, alt: "자습실" } } as const;
function RoomPic({ name, thumb = false, tone = false }: { name: keyof typeof ROOM; thumb?: boolean; tone?: boolean }) {
  const r = ROOM[name];
  // eslint-disable-next-line @next/next/no-img-element
  const el = <img src={`/img/tour/room-${name}.webp?v=2`} alt={thumb ? "" : `${r.alt} 그림`} width={r.w} height={r.h} className={thumb ? "tour-floor-thumb" : "tour-room-pic"} loading={thumb ? "eager" : "lazy"} decoding="async" draggable={false} />;
  // 휴대폰에서는 하늘색 · 흰색 그림, 컴퓨터에서는 수채 그림
  return tone ? <picture><source media="(max-width: 899px)" srcSet={`/img/tour/blue/room-${name}.webp?v=2`} />{el}</picture> : el;
}

const STUDY_SPACE = [
  { src: "/img/tour/study-space-2.webp?v=1", alt: "긴 책상이 놓인 스터디 공간 사진", w: 1050, h: 1400 },
  { src: "/img/tour/study-space-1.webp?v=1", alt: "칸막이 책상이 놓인 스터디 공간 사진", w: 1050, h: 1400 },
];

// 점 자리(x · y) + 이름표 자리(lx · ly): 이름표는 물건을 가리지 않게 옆 빈 곳에 (2026-12-07 Vella)
const hot = (x: number, y: number, lx: number, ly: number) => ({ "--x": `${x}%`, "--y": `${y}%`, "--lx": `${lx}%`, "--ly": `${ly}%` }) as React.CSSProperties;

export default function CenterBuilding({ place, photos, tone = false }: { place: TourPlace; photos: string[]; tone?: boolean }) {
  const main = place.links.find((l) => l.main);
  return (
    <section className="tour-bldg" aria-label="YBM 서면센터 건물 안">
      <p className="tour-bldg-hint">층을 눌러 들어가 보세요</p>
      <div className="tour-bldg-roof"><b>YBM</b><span>부산 서면센터</span></div>

      <details className="tour-floor f-class" name="center-floor">
        <summary>
          <span className="fl">8F</span>
          <span className="nm"><b>Vella쌤 강의실</b><small>{CLASSROOM} · 현장 수업</small></span>
          <RoomPic name="class" thumb tone={tone} />
          <span className="go">들어가기</span>
        </summary>
        <div className="tour-room-in">
          {/* 그림 속 물건을 눌러요: 화이트보드 = 시간표 · 책상 = 교재 신청 · 문 = 수강 신청 (아래 버튼과 같은 곳으로 가요) */}
          <div className="tour-hot">
            <RoomPic name="class" tone={tone} />
            <a href="/?home=1#courses" style={hot(28, 34, 28, 8)}><i /><b>수업 시간표</b></a>
            <a href="/guide/onsite" style={hot(52, 88, 52, 68)}><i /><b>교재 신청</b></a>
            {main && <a href={main.href} style={hot(86, 45, 68, 45)} {...(main.out ? { target: "_blank", rel: "noopener noreferrer" } : {})}><i /><b>수강 신청</b></a>}
          </div>
          <p className="tour-hot-hint">그림 속 {tone ? <><span className="ph-only">파란</span><span className="pc-only">노란</span></> : "노란"} 점을 눌러 보세요</p>
          <h2>{place.title}</h2>
          <ul className="tour-lines">{place.lines.map((l) => <li key={l}>{l}</li>)}</ul>
          <div className="tour-things">
            {place.links.map((l, n) => (
              <a key={l.href + l.label} href={l.href} className={`tour-thing${l.main ? " main" : ""}`} {...(l.out ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                <span className="n">{n + 1}</span><b>{l.label}</b><i aria-hidden="true">{l.out ? "↗" : "›"}</i>
              </a>
            ))}
          </div>
        </div>
      </details>

      <details className="tour-floor f-study" name="center-floor">
        <summary>
          <span className="fl">STUDY</span>
          <span className="nm"><b>생생한 스터디 현장</b><small>열공하는 베비들</small></span>
          <RoomPic name="study" thumb tone={tone} />
          <span className="go">들어가기</span>
        </summary>
        <div className="tour-room-in">
          {/* 스터디 인증 사진(쌤이 고른 것)은 그림 속 화이트보드에 엽서처럼 붙여요 — 누르면 크게 (2026-12-08 Vella) */}
          <StudyBoard photos={photos}><RoomPic name="study" tone={tone} /></StudyBoard>
          {photos.length > 0 && <p className="tour-hot-hint">칠판에 붙은 사진을 누르면 크게 볼 수 있어요</p>}
          <h2>수업 전에 조별로 모여 함께 공부해요</h2>
          <ul className="tour-lines">
            <li>문풀반은 수업 전에 조별 스터디를 해요.</li>
            <li>스터디를 마치면 조장이 홈페이지에 스터디 인증을 남겨요.</li>
          </ul>
          {photos.length === 0 && <p className="tour-room-empty">스터디 인증 사진이 곧 칠판에 붙어요.</p>}
          {/* 실제 스터디 공간 사진 (2026-12-09 Vella가 찍은 사진 2장 · 가로 1050px로 줄임 · 긴 책상 사진의 와이파이 안내문은 흐리게 처리) */}
          <p className="tour-things-title">실제 스터디 공간이에요</p>
          <Photos items={STUDY_SPACE} />
        </div>
      </details>

      <details className="tour-floor f-self" name="center-floor">
        <summary>
          <span className="fl">자습</span>
          <span className="nm"><b>자습실</b><small>층마다 있어요</small></span>
          <RoomPic name="self" thumb tone={tone} />
          <span className="go">들어가기</span>
        </summary>
        <div className="tour-room-in">
          <RoomPic name="self" tone={tone} />
          <h2>편한 곳에서 자유롭게 공부해요</h2>
          <ul className="tour-lines">
            <li>YBM 부산 서면센터에는 층마다 자습 공간이 있어요.</li>
            <li>학원 운영 시간 안에 편한 곳에서 쓸 수 있어요.</li>
          </ul>
        </div>
      </details>

      <div className="tour-bldg-door">
        <span className="fl">1F</span>
        {main ? <a href={main.href} className="tour-btn main" {...(main.out ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{main.label}{main.out ? " ↗" : ""}</a> : null}
      </div>
    </section>
  );
}
