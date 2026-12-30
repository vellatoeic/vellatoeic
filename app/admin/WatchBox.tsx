import Link from "next/link";
import Icon from "@/components/Icon";
import { COURSES, KINDS, TIME_SLOTS, TRACKS, type TimeSlot } from "@/lib/config";
import type { Application } from "@/lib/db";
import { crossEligible, crossSlots } from "@/lib/cross";
import type { WatchItem } from "@/lib/studentWatch";
import { doneWatch, saveWatch } from "@/app/watchActions";
import CloseOnSubmitForm from "./CloseOnSubmitForm";

// 따로 확인할 학생: 신청 관리 맨 위 (2026-12-30 Vella). 규칙 lib/studentWatch.ts
export default function WatchBox({ items, cohort }: { items: WatchItem<Application>[]; cohort: string }) {
  return (
    <section id="watch" className="card scroll-mt-24 !p-4">
      <p className="font-jua text-xl text-sky-ink"><Icon name="alert" size={24} className="mr-1" />따로 확인할 학생 {items.length > 0 && `${items.length}명`}</p>
      {items.length === 0 && <p className="mt-1 text-sm text-slate-500">지금은 없어요.</p>}
      <ul className="mt-2 divide-y divide-sky-main/30">
        {items.map(({ app: a, ...x }) => (
          <li key={`${x.cohort}:${x.name}`} className="flex items-start gap-3 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                {a ? <Link href={`/admin/students/${a.id}`} className="font-bold text-sky-ink underline decoration-sky-main underline-offset-2">{x.name}</Link> : <b className="text-sky-ink">{x.name}</b>}
                <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${!a ? "bg-slate-100 text-slate-500" : a.status === "pending" ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>{!a ? "아직 신청 전" : a.status === "pending" ? "신청함 · 입금 전" : "납부 완료"}</span>
                <span className="text-sm text-slate-500">{Number(x.cohort.slice(5))}월{a && ` · ${COURSES[a.course].label} ${TRACKS[a.track]}${a.slot ? ` · ${TIME_SLOTS[a.slot]}` : ""} · ${KINDS[a.kind].short}`}</span>
              </p>
              {x.cross && <p className="mt-0.5 text-sm text-sky-deep">첫 주 {TIME_SLOTS[x.cross]} 교차수강 안내 팝업 · {!a ? "납부 완료되면 학생에게 떠요" : a.status === "pending" ? "납부 완료되면 학생에게 떠요" : a.kind === "online" ? "불라방 학생은 신청 없이 들을 수 있어 뜨지 않아요" : crossSlots(a).includes(x.cross) && crossEligible(a) ? "학생에게 보여요" : "이 반은 그 시간대 수업이 없거나 교차수강 신청을 받지 않는 달이라 뜨지 않아요"}</p>}
              {x.notes.map((n) => <p key={n} className="mt-0.5 whitespace-pre-line text-sm text-slate-700">{n}</p>)}
            </div>
            <form action={doneWatch}>
              <input type="hidden" name="cohort" value={x.cohort} /><input type="hidden" name="name" value={x.name} />
              <button className="shrink-0 rounded-full bg-sky-soft px-3 py-1.5 text-xs font-bold text-sky-ink">확인 끝</button>
            </form>
          </li>
        ))}
      </ul>
      <details className="mt-1">
        <summary className="cursor-pointer text-sm font-bold text-sky-deep">+ 학생 추가</summary>
        <CloseOnSubmitForm action={saveWatch} className="mt-2 grid gap-2 sm:grid-cols-[9rem_8rem_1fr_11rem_auto] sm:items-end">
          <label><span className="label">수강 월</span><input type="month" name="cohort" defaultValue={cohort} required className="input" /></label>
          <label><span className="label">이름</span><input name="name" required maxLength={20} placeholder="홍길동" className="input" /></label>
          <label><span className="label">확인할 내용</span><input name="note" required maxLength={200} placeholder="예) 첫 주는 저녁반 수강 희망" className="input" /></label>
          <label><span className="label">첫 주 교차수강 안내</span><select name="cross" defaultValue="" className="input"><option value="">안 함</option>{(Object.keys(TIME_SLOTS) as TimeSlot[]).map((s) => <option key={s} value={s}>{TIME_SLOTS[s]}으로</option>)}</select></label>
          <button className="btn !py-3">저장</button>
        </CloseOnSubmitForm>
        <p className="mt-1.5 text-xs text-slate-500">신청 전에도 적어 둘 수 있어요. 신청이 들어오면 상태가 저절로 바뀌어요. 이름은 수강증과 똑같이 적어 주세요.</p>
      </details>
    </section>
  );
}
