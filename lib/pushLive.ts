import "server-only";
import { canWatch } from "./access";
import { classDaysOf } from "./classCalendar";
import { TIME_SLOTS, isAlt, type CourseId, type TimeSlot } from "./config";
import { crossMonth } from "./cross";
import { listApplications, listCross, type Lecture } from "./db";
import { pushTo } from "./push";
import { liveNos } from "./pushTargets";

// 방송이 수업 칸에 올라왔을 때 알림 (2026-12-22 Vella): 그 수업을 듣는 불라방 학생(자기 수강 시간) + 쌤 기기
export async function notifyLive(o: { cohort: string; day: string; title: string; targets: { course: CourseId; part: "rc" | "lc"; slot: TimeSlot }[]; admins: boolean }) {
  const lectures = o.targets.map((t) => ({ id: "", cohort: o.cohort, ...t, title: o.title, youtube_id: "", created_at: new Date().toISOString(), class_day: o.day }) as Lecture);
  const apps = (await listApplications()).filter((a) => a.cohort === o.cohort && canWatch(a) && a.kind === "online");
  // 격일반은 자기 수업일에만 (반·과정마다 수업일을 한 번씩만 읽어요)
  const days: Record<string, string[]> = {};
  const byTrack = new Map<string, string[]>();
  for (const a of apps.filter((x) => isAlt(x.track))) {
    const k = `${a.course}:${a.track}`;
    if (!byTrack.has(k)) byTrack.set(k, await classDaysOf(a));
    days[a.id] = byTrack.get(k)!;
  }
  const nos = liveNos(apps, lectures, days, crossMonth(o.cohort) ? (await listCross(o.cohort, o.day)).filter((m) => m.day === o.day) : []);
  const part = o.targets[0]?.part.toUpperCase() ?? "";
  const slot = o.targets[0] ? TIME_SLOTS[o.targets[0].slot] : "";
  const sent = nos.length
    ? await pushTo({ nos }, { title: "라이브 방송이 시작됐어요", body: `${slot} ${part} 수업 · 눌러서 강의실에서 [라이브 입장]`, url: "/class", tag: "live" }, { kind: "live", target: o.title })
    : { reach: 0 };
  if (o.admins) await pushTo({ admins: true }, { title: "방송이 수업 칸에 연결됐어요", body: `${o.title} · 불라방 ${nos.length}명 중 알림 켠 ${sent.reach}명에게 알렸어요`, url: "/admin/lectures", tag: "live-admin" }, { kind: "live", target: "쌤 기기" });
}
