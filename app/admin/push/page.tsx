import LoginForm from "../LoginForm";
import AdminTabs from "../AdminTabs";
import Icon from "@/components/Icon";
import PushToggle from "@/components/PushToggle";
import PushForm, { type PushCohort } from "./PushForm";
import { isAdmin } from "@/lib/auth";
import { isPreview, listApplications, listPushLog, listPushSubs } from "@/lib/db";
import { canWatch } from "@/lib/access";
import { classCohortNow } from "@/lib/classCohort";
import { cohortSlots, classSlotLabel, KINDS, TIME_SLOTS } from "@/lib/config";
import { pushPublicKey } from "@/lib/push";
import { sendTestPush } from "@/app/pushActions";
import { safe } from "@/lib/safe";

export const dynamic = "force-dynamic";
export const metadata = { title: "알림 보내기 · 관리", robots: { index: false } };
const card = "rounded-[20px] bg-white p-5 shadow-[0_2px_0_#d5ecf9]";
const when = (iso: string) => new Date(Date.parse(iso) + 9 * 3600 * 1000).toISOString().slice(5, 16).replace("-", "/").replace("T", " ");
const KIND_LABEL: Record<string, string> = { manual: "쌤이 보냄", live: "방송 시작", test: "시험" };

// 관리 [알림 보내기] (2026-12-22 Vella): 휴대폰 알림을 전체 · 반 · 특정 학생에게. 방송이 올라오면 자동으로도 가요(쌤 + 그 수업 불라방 학생).
export default async function PushPage() {
  if (!(await isAdmin())) return <LoginForm preview={isPreview} />;
  const now = await classCohortNow();
  const [apps, subs, log, publicKey] = await Promise.all([
    listApplications(),
    safe("push.subs", () => listPushSubs(), []),
    safe("push.log", () => listPushLog(15), []),
    safe("push.key", () => pushPublicKey(), ""),
  ]);
  const onNos = new Set(subs.map((s) => s.student_no).filter(Boolean));
  const adminDevices = subs.filter((s) => s.is_admin).length;
  // 수업 중인 달부터 뒤의 달 중 납부 완료 학생이 있는 달 (다음 달 예비수강생에게도 보낼 수 있게)
  const months = [...new Set(apps.filter((a) => canWatch(a) && a.cohort >= now).map((a) => a.cohort))].sort();
  const cohorts: PushCohort[] = (months.length ? months : [now]).map((c) => {
    const seen = new Set<string>();
    const students = apps.filter((a) => a.cohort === c && canWatch(a) && a.student_no).sort((a, b) => b.created_at.localeCompare(a.created_at)).flatMap((a) => {
      if (seen.has(a.student_no!)) return [];
      seen.add(a.student_no!);
      return [{ no: a.student_no!, name: a.name, label: `${classSlotLabel(a)} · ${KINDS[a.kind].short}`, course: a.course, slot: a.slot, kind: a.kind, on: onNos.has(a.student_no!) }];
    });
    return { value: c, label: `${Number(c.slice(5))}월`, slots: cohortSlots(c).map((s) => ({ value: s, label: TIME_SLOTS[s] })), students };
  });
  const cur = cohorts.find((c) => c.value === now) ?? cohorts[0];
  const onCur = cur.students.filter((s) => s.on).length;

  return (
    <div className="space-y-5">
      <AdminTabs active="push" />
      <h1 className="flex items-center gap-2 font-jua text-2xl text-sky-ink"><Icon name="bell" size={30} />알림 보내기</h1>

      <section className={`${card} space-y-2`}>
        <p className="font-jua text-lg text-sky-ink">{cur.label} 알림을 켠 학생 {onCur}명 <span className="text-sm font-normal text-slate-500">/ 납부 완료 {cur.students.length}명</span></p>
        <p className="text-sm text-slate-600">학생이 [내 정보]에서 <b>알림 켜기</b>를 눌러야 받을 수 있어요. 아이폰은 홈 화면에 추가한 뒤에 켤 수 있어요. 방송이 올라오면 그 수업 <b>불라방 학생</b>과 <b>쌤 기기</b>에 알림이 자동으로 가요.</p>
      </section>

      <section className={`${card} space-y-3`}>
        <p className="font-jua text-lg text-sky-ink">쌤 기기 알림 <span className="text-sm font-normal text-slate-500">방송이 자동으로 연결되면 알려줘요 · 지금 {adminDevices}대</span></p>
        {publicKey ? <PushToggle publicKey={publicKey} admin /> : <p className="text-sm text-red-600">알림 열쇠를 만들지 못했어요. 새로고침해 주세요.</p>}
        {adminDevices > 0 && <form action={sendTestPush}><button className="text-sm font-bold text-sky-deep underline">켜 둔 쌤 기기로 시험 알림 보내기</button></form>}
      </section>

      <section className={`${card} space-y-3`}>
        <p className="font-jua text-lg text-sky-ink">학생에게 알림 보내기</p>
        <PushForm cohorts={cohorts} first={cur.value} />
      </section>

      <details className={card}>
        <summary className="cursor-pointer font-jua text-lg text-sky-ink">보낸 알림 기록 <span className="text-sm font-normal text-slate-500">최근 {log.length}건</span></summary>
        <div className="mt-3 divide-y divide-sky-soft text-sm">
          {log.map((l) => (
            <div key={l.id} className="py-2">
              <p className="flex flex-wrap items-center gap-2"><span className="text-xs text-slate-400">{when(l.sent_at)}</span><span className="rounded-full bg-sky-soft px-2 py-0.5 text-xs font-bold text-sky-deep">{KIND_LABEL[l.kind] ?? l.kind}</span><b className="text-sky-ink">{l.title}</b></p>
              {l.body && <p className="text-slate-600">{l.body}</p>}
              <p className="text-xs text-slate-400">{l.target} · 기기 {l.ok}/{l.total}대 성공</p>
            </div>
          ))}
          {log.length === 0 && <p className="py-2 text-slate-400">아직 보낸 알림이 없어요.</p>}
        </div>
      </details>
    </div>
  );
}
