import { classDaysOf } from "@/lib/classCalendar";
import { TIME_SLOTS, timeRange, todayKST } from "@/lib/config";
import { crossAllowed, crossDays, crossSlots, type CrossApp } from "@/lib/cross";
import { getSetting, listCross } from "@/lib/db";
import { safe } from "@/lib/safe";
import { givenName, inviteDays, parseWatch, WATCH_KEY } from "@/lib/studentWatch";
import { dayLabelKo } from "@/lib/viewWindow";
import RemindPopup from "./RemindPopup";

// 첫 주 교차수강 안내 (2026-12-30 Vella): 쌤이 '따로 확인할 학생'에 첫 주 시간대를 적어 둔 학생만, 납부 완료 뒤 하루 한 번.
// 첫 주 날짜를 모두 신청했거나 신청할 날이 지나면 안 떠요.
export default async function CrossInvite({ apps }: { apps: (CrossApp & { name: string })[] }) {
  const ok = apps.filter(crossAllowed);
  if (ok.length === 0) return null;
  const found = await safe("crossInvite", async () => {
    const list = parseWatch(await getSetting(WATCH_KEY)).filter((e) => e.cross);
    for (const a of ok) {
      const slot = list.find((e) => e.cohort === a.cohort && e.name.replace(/\s+/g, "") === a.name.replace(/\s+/g, ""))?.cross;
      if (!slot || !crossSlots(a).includes(slot)) continue;
      const taken = new Set((await listCross(a.cohort)).filter((m) => m.app_id === a.id).map((m) => m.day));
      const days = crossDays(inviteDays(await classDaysOf(a), taken, todayKST()), todayKST(), a.kind); // 지금 신청할 수 있는 날만
      if (days.length > 0) return { a, slot, days };
    }
    return null;
  }, null);
  if (!found) return null;
  const { a, slot, days } = found;
  return <RemindPopup calm storageKey={`vella-cross-invite:${a.id}:${todayKST()}`} title={`${givenName(a.name)}님! 첫 주 ${TIME_SLOTS[slot]} 신청하셨죠?`}
    body={`${TIME_SLOTS[slot]}(${timeRange(a, slot)})을 들으려면 교차수강 신청이 필요해요.\n아래 날짜에서 ${TIME_SLOTS[slot]}을 눌러 주세요.\n\n${days.map(dayLabelKo).join(" · ")}\n\n수업 전날까지 신청할 수 있어요.`}
    href="/class/cross" cta="교차수강 신청하러 가기" />;
}
