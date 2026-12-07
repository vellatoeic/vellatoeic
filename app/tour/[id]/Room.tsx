import type { TourPlace } from "../places";
import { ROOM_PICS, ROOM_PLANS } from "../rooms";

// 건물 안 방 그림: 그림 속 점(물건)을 누르면 아래 버튼과 같은 곳으로 가요. 그림이 등록되지 않은 건물은 아무것도 안 그려요.
export default function Room({ place, tone }: { place: TourPlace; tone: boolean }) {
  const pic = ROOM_PICS[place.id], plan = ROOM_PLANS[place.id];
  if (!pic || !plan) return null;
  return (
    <>
      <div className="tour-hot">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/img/tour/${tone ? "blue/" : ""}room-${place.id}.webp?v=${pic.ver}`} alt={`${plan.alt} 그림`} width={pic.w} height={pic.h} className="tour-room-pic" decoding="async" draggable={false} />
        {plan.hots.map((h) => {
          const l = place.links[h.link];
          return l ? <a key={h.label} href={l.href} style={{ left: `${h.x}%`, top: `${h.y}%` }} {...(l.out ? { target: "_blank", rel: "noopener noreferrer" } : {})}><i /><b>{h.label}</b></a> : null;
        })}
      </div>
      <p className="tour-hot-hint">그림 속 {tone ? "흰" : "노란"} 점을 눌러 보세요</p>
    </>
  );
}
