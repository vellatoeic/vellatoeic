"use client";
import { useActionState, useMemo, useState } from "react";
import { sendManualPush, type PushFormState } from "@/app/pushActions";
import { PUSH_BODY_MAX, PUSH_LINKS, PUSH_TITLE_MAX } from "@/lib/pushLinks";

export type PushStudent = { no: string; name: string; label: string; course: string; slot: string | null; kind: string; on: boolean };
export type PushCohort = { value: string; label: string; slots: { value: string; label: string }[]; students: PushStudent[] };

const chip = (on: boolean) => `cursor-pointer rounded-full px-3.5 py-1.5 text-sm font-bold ${on ? "bg-sky-deep text-white" : "bg-sky-soft text-sky-deep"}`;
const COURSES = [{ value: "start", label: "시작반" }, { value: "solve", label: "문풀반" }, { value: "intensive", label: "속성반" }];
const KINDS = [{ value: "onsite", label: "현장" }, { value: "online", label: "불라방" }];

// 알림 보내기 칸: 수강 월 → 누구에게(전체 · 반 · 특정 학생) → 제목 · 내용 → 보내기 전 인원 확인
export default function PushForm({ cohorts, first }: { cohorts: PushCohort[]; first: string }) {
  const [state, action, pending] = useActionState<PushFormState, FormData>(sendManualPush, {});
  const [cohort, setCohort] = useState(first);
  const [scope, setScope] = useState<"all" | "class" | "students">("all");
  const [courses, setCourses] = useState<string[]>([]);
  const [slots, setSlots] = useState<string[]>([]);
  const [kinds, setKinds] = useState<string[]>([]);
  const [nos, setNos] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const cur = cohorts.find((c) => c.value === cohort) ?? cohorts[0];
  const toggle = (list: string[], set: (v: string[]) => void, v: string) => set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const has = (list: string[], v: string | null) => list.length === 0 || (!!v && list.includes(v));

  const targets = useMemo(() => {
    const all = cur?.students ?? [];
    if (scope === "all") return all;
    if (scope === "students") return all.filter((s) => nos.includes(s.no));
    return all.filter((s) => has(courses, s.course) && has(slots, s.slot) && has(kinds, s.kind));
  }, [cur, scope, nos, courses, slots, kinds]);
  const onCount = targets.filter((s) => s.on).length;
  const found = useMemo(() => {
    const k = q.replace(/\s/g, "");
    const all = cur?.students ?? [];
    return (k ? all.filter((s) => s.name.includes(k) || s.no.includes(k)) : all).slice(0, 40);
  }, [cur, q]);

  if (!cur) return <p className="text-sm text-slate-500">납부 완료 학생이 있는 달이 아직 없어요.</p>;
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="cohort" value={cohort} />
      <input type="hidden" name="scope" value={scope} />
      {courses.map((v) => <input key={v} type="hidden" name="course" value={v} />)}
      {slots.map((v) => <input key={v} type="hidden" name="slot" value={v} />)}
      {kinds.map((v) => <input key={v} type="hidden" name="kind" value={v} />)}
      {scope === "students" && nos.map((v) => <input key={v} type="hidden" name="no" value={v} />)}

      {cohorts.length > 1 && (
        <div className="space-y-1.5">
          <p className="text-sm font-bold text-slate-600">수강 월</p>
          <div className="flex flex-wrap gap-2">{cohorts.map((c) => <button type="button" key={c.value} onClick={() => { setCohort(c.value); setNos([]); setSlots([]); }} className={chip(c.value === cohort)}>{c.label} {c.students.length}명</button>)}</div>
        </div>
      )}

      <div className="space-y-1.5">
        <p className="text-sm font-bold text-slate-600">누구에게 보낼까요?</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setScope("all")} className={chip(scope === "all")}>전체 학생</button>
          <button type="button" onClick={() => setScope("class")} className={chip(scope === "class")}>반 고르기</button>
          <button type="button" onClick={() => setScope("students")} className={chip(scope === "students")}>학생 지정</button>
        </div>
      </div>

      {scope === "class" && (
        <div className="space-y-2 rounded-2xl bg-sky-soft/50 p-3">
          <div className="flex flex-wrap items-center gap-2"><span className="w-14 text-xs text-slate-500">반</span>{COURSES.map((c) => <button type="button" key={c.value} onClick={() => toggle(courses, setCourses, c.value)} className={chip(courses.includes(c.value))}>{c.label}</button>)}</div>
          <div className="flex flex-wrap items-center gap-2"><span className="w-14 text-xs text-slate-500">시간</span>{cur.slots.map((c) => <button type="button" key={c.value} onClick={() => toggle(slots, setSlots, c.value)} className={chip(slots.includes(c.value))}>{c.label}</button>)}</div>
          <div className="flex flex-wrap items-center gap-2"><span className="w-14 text-xs text-slate-500">형태</span>{KINDS.map((c) => <button type="button" key={c.value} onClick={() => toggle(kinds, setKinds, c.value)} className={chip(kinds.includes(c.value))}>{c.label}</button>)}</div>
          <p className="text-xs text-slate-500">안 고른 줄은 모두 포함이에요. (예: 문풀반 + 불라방만 누르면 문풀반 불라방 오전·저녁 모두)</p>
        </div>
      )}

      {scope === "students" && (
        <div className="space-y-2 rounded-2xl bg-sky-soft/50 p-3">
          {nos.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {cur.students.filter((s) => nos.includes(s.no)).map((s) => (
                <button type="button" key={s.no} onClick={() => setNos(nos.filter((x) => x !== s.no))} className="rounded-full bg-sky-deep px-3 py-1 text-sm font-bold text-white">{s.name} ×</button>
              ))}
            </div>
          )}
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="이름이나 개인번호로 찾기" className="w-full rounded-xl border border-sky-deep/15 bg-white px-3 py-2 text-sm" />
          <div className="max-h-64 divide-y divide-sky-soft overflow-y-auto rounded-xl bg-white">
            {found.map((s) => (
              <label key={s.no} className="flex cursor-pointer items-center gap-2 px-3 py-2 text-sm">
                <input type="checkbox" checked={nos.includes(s.no)} onChange={() => toggle(nos, setNos, s.no)} />
                <b className="text-sky-ink">{s.name}</b>
                <span className="min-w-0 flex-1 truncate text-xs text-slate-500">{s.label}</span>
                <span className={`shrink-0 text-xs font-bold ${s.on ? "text-emerald-600" : "text-slate-300"}`}>{s.on ? "알림 켬" : "알림 꺼짐"}</span>
              </label>
            ))}
            {found.length === 0 && <p className="px-3 py-3 text-sm text-slate-400">찾는 학생이 없어요.</p>}
          </div>
        </div>
      )}

      <div className="space-y-2">
        <label className="block text-sm font-bold text-slate-600">제목 <span className="font-normal text-slate-400">{title.length}/{PUSH_TITLE_MAX}</span>
          <input name="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={PUSH_TITLE_MAX} required className="mt-1 w-full rounded-xl border border-sky-deep/15 bg-white px-3 py-2.5 font-normal" />
        </label>
        <label className="block text-sm font-bold text-slate-600">내용 <span className="font-normal text-slate-400">{body.length}/{PUSH_BODY_MAX}</span>
          <textarea name="body" value={body} onChange={(e) => setBody(e.target.value)} maxLength={PUSH_BODY_MAX} rows={3} className="mt-1 w-full rounded-xl border border-sky-deep/15 bg-white px-3 py-2.5 font-normal" />
        </label>
        <label className="block text-sm font-bold text-slate-600">알림을 누르면 열릴 화면
          <select name="url" defaultValue="/class" className="mt-1 w-full rounded-xl border border-sky-deep/15 bg-white px-3 py-2.5 font-normal">{PUSH_LINKS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}</select>
        </label>
      </div>

      <div className="rounded-2xl bg-slate-50 px-4 py-3 text-sm">
        <p className="font-bold text-sky-ink">대상 {targets.length}명 중 알림을 켠 학생 <span className={onCount === 0 ? "text-red-600" : "text-emerald-700"}>{onCount}명</span>에게 가요</p>
        {targets.length > onCount && <p className="mt-0.5 text-xs text-slate-500">알림을 안 켠 {targets.length - onCount}명은 받지 못해요. 꼭 봐야 하는 내용은 [공지]에도 올려 주세요.</p>}
      </div>
      {state.error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-bold text-red-700">{state.error}</p>}
      {state.ok && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-700">{state.ok}</p>}
      <button className="btn w-full" disabled={pending || onCount === 0 || !title.trim()} onClick={(e) => { if (!window.confirm(`알림을 켠 ${onCount}명에게 바로 보내요. 보낸 알림은 되돌릴 수 없어요. 보낼까요?`)) e.preventDefault(); }}>{pending ? "보내는 중…" : `${onCount}명에게 알림 보내기`}</button>
    </form>
  );
}
