"use client";

import Icon from "@/components/Icon";
import IconText from "@/components/IconText";
import { keep } from "@/lib/keep";
import { CLASSROOM } from "@/lib/config";
import { useActionState, useState } from "react";
import { registerSpecialLecture, type FormState } from "@/app/actions";
import ReviewUpload from "./ReviewUpload";

// full = 현장 정원(90명)이 다 참 · deposit = 보증금이 있는 특강(11월까지)
// opens = 아직 신청 전(예: '12/14(월) 00:00부터 신청해요') · review = 네이버 후기 확인이 아직 필요한 특강
type Option = { id: string; round?: string; title: string; when: string; closed: boolean; badge: string | null; full?: boolean; deposit?: boolean; opens?: string | null; review?: boolean };

// needPin=false: 구글·카카오만 방식 (로그인한 학생 신청으로 확인해서 3번 칸이 없어요)
export default function SpecialForm({ events, needPin = true, reviewUrl }: { events: Option[]; needPin?: boolean; reviewUrl?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(registerSpecialLecture, {});
  const [mode, setMode] = useState(""); // 신청 직후 제목: 불라방·보증금 없는 현장은 바로 확정, 보증금 있는 현장은 입금 후 확정
  const single = events.length === 1 && !events[0].closed ? events[0] : null; // 고를 특강이 하나면 고르는 칸 없이 바로
  const [eventId, setEventId] = useState(single?.id ?? "");
  const picked = events.find((e) => e.id === eventId);
  const waitDeposit = mode === "onsite" && !!picked?.deposit;
  const [passed, setPassed] = useState<string[]>([]); // 방금 후기가 확인된 특강
  const needReview = !!picked?.review && !passed.includes(picked.id);

  if (state.ok) {
    return (
      <div className="card space-y-3 text-center">
        <p className={`font-jua text-2xl ${waitDeposit ? "text-amber-600" : "text-emerald-600"}`}><span className="inline-flex items-center gap-2"><Icon name={waitDeposit ? "hourglass" : "check"} size={30} />{waitDeposit ? "보증금 입금 후 확정돼요" : "신청이 확정됐어요"}</span></p>
        <p className="text-slate-700">{state.ok.split(". ").map((line, i, all) => <span key={i} className="block">{line}{i < all.length - 1 ? "." : ""}</span>)}</p>
        <button type="button" onClick={() => window.location.reload()} className="btn-ghost !py-2 text-sm">다른 특강도 신청하기</button>
      </div>
    );
  }

  return (
    <form onSubmit={keep(action)} className="card space-y-5">
      {single ? (
        <div>
          <input type="hidden" name="event_id" value={single.id} />
          <span className="flex flex-wrap items-center gap-x-2 text-sm text-sky-deep">{single.round && <span className="rounded-full bg-sky-deep px-2.5 py-0.5 font-jua text-xs text-white">{single.round}</span>}{single.when}{single.badge && <span className="rounded-full bg-red-500 px-2 py-0.5 font-jua text-xs text-white">{single.badge}</span>}</span>
          <b className="mt-0.5 block font-jua text-xl text-sky-ink"><IconText text={single.title} /></b>
          {single.review && !passed.includes(single.id) && <span className="mt-1 block text-sm font-bold text-sky-deep">네이버 후기를 남기면 무료 특강을 들을 수 있어요</span>}
          {single.full && <span className="mt-1 block text-sm font-bold text-amber-700">현장 자리가 다 찼어요 · 불라방으로 신청할 수 있어요</span>}
        </div>
      ) : (
      <div>
        <p className="label">특강 선택</p>
        <div className="space-y-2">
          {events.map((event) => (
            <label key={event.id} className={`flex items-start gap-3 rounded-xl p-3 ${event.closed ? "bg-slate-100 opacity-70" : "bg-sky-soft"}`}>
              <input type="radio" name="event_id" value={event.id} required disabled={event.closed} onChange={() => setEventId(event.id)} className="mt-1 accent-sky-deep" />
              <span>
                {event.round && <span className={`mb-1 inline-block rounded-full px-2.5 py-0.5 font-jua text-xs text-white ${event.closed ? "bg-slate-400" : "bg-sky-deep"}`}>{event.round}</span>}
                <b className="block text-sky-ink"><IconText text={event.title} /></b>
                <span className="text-sm text-slate-600">{event.when}</span>
                {event.closed
                  ? <span className="mt-1 block text-sm font-bold text-slate-500">{event.opens ?? "신청이 마감됐어요"}</span>
                  : event.badge && <span className="mt-1 inline-block rounded-full bg-red-500 px-2 py-0.5 font-jua text-xs text-white">{event.badge}</span>}
                {!event.closed && event.review && !passed.includes(event.id) && <span className="mt-1 block text-sm font-bold text-sky-deep">네이버 후기를 남기면 무료 특강을 들을 수 있어요</span>}
                {!event.closed && event.full && <span className="mt-1 block text-sm font-bold text-amber-700">현장 자리가 다 찼어요 · 불라방으로 신청할 수 있어요</span>}
              </span>
            </label>
          ))}
        </div>
      </div>
      )}

      {needReview && picked && <ReviewUpload eventId={picked.id} reviewUrl={reviewUrl} onPass={() => setPassed((x) => [...x, picked.id])} />}
      {picked?.review && passed.includes(picked.id) && <p className="rounded-xl bg-emerald-50 p-3 text-center text-sm font-bold text-emerald-700">후기 고마워요! 이제 무료 특강을 신청할 수 있어요</p>}

      {picked && <div>
        <p className="label">참여 방법</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className={`flex items-start gap-3 rounded-xl p-3 ${picked?.full ? "bg-slate-100 opacity-70" : "bg-sky-soft"}`}>
            <input type="radio" name="mode" value="onsite" required disabled={!!picked?.full} onChange={() => setMode("onsite")} className="mt-1 accent-sky-deep" />
            <span><b className="block text-sky-ink">현장</b><span className="text-sm text-slate-600">{CLASSROOM}에서 들어요.<br />{picked?.full ? "현장 자리가 다 찼어요" : picked?.deposit ? "보증금 1만원(30분 안 입금) · 특강 당일 현장에서 100% 환급" : "신청하면 바로 확정돼요"}</span></span>
          </label>
          <label className="flex items-start gap-3 rounded-xl bg-sky-soft p-3">
            <input type="radio" name="mode" value="online" required onChange={() => setMode("online")} className="mt-1 accent-sky-deep" />
            <span><b className="block text-sky-ink">불라방</b><span className="text-sm text-slate-600">유튜브 라이브로 실시간으로만 들어요 · 다시 보기가 없어요.</span></span>
          </label>
        </div>
      </div>}

      {needPin && picked && <div className="space-y-3">
        <p className="label">강의실 로그인 정보</p>
        <input name="name" className="input" placeholder="이름" autoComplete="name" />
        <input name="pin" className="input tracking-[0.3em]" placeholder="강의실 비밀번호 4자리" inputMode="numeric" maxLength={4} type="password" />
        <p className="text-xs text-slate-500">교재 신청할 때 정한 이름과 강의실 비밀번호를 입력해 주세요.</p>
      </div>}

      {state.error && <p className="text-sm font-bold text-red-600">{state.error}</p>}
      <button className="btn w-full" disabled={pending || needReview || events.every((e) => e.closed)}>{pending ? "신청 중…" : events.every((e) => e.closed) ? (events.some((e) => e.opens) ? "아직 신청 전이에요" : "신청이 마감됐어요") : needReview ? "후기 캡처를 올리면 신청할 수 있어요" : "특강 신청하기"}</button>
    </form>
  );
}
