"use client";

import { keep } from "@/lib/keep";
import { useActionState, useEffect, useRef, useState } from "react";
import { HEARD_ETC, HEARD_FROM } from "@/lib/config";
import { saveMissionIntro, type FormState } from "@/app/actions";

type Intro = { phone: string; prev_score: string; target_score: string; exam_month: string; affiliation: string; instagram: string; message: string; heard_from: string };

const field = "mt-1 block w-full rounded-xl border-2 border-[#d9edf9] bg-[#f9fdff] px-2.5 py-2 text-sm text-sky-ink outline-none focus:border-sky-deep";

export default function IntroForm({ intro }: { intro: Intro }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveMissionIntro, {});
  const ref = useRef<HTMLFormElement>(null);
  // '소개 수정하기'로 펼친 경우, 저장되면 바로 접어요.
  useEffect(() => {
    if (state.ok) ref.current?.closest("details")?.removeAttribute("open");
  }, [state]);
  // 전에 고른 경로를 미리 체크해 둬요 (', '로 이은 글 · '기타: …')
  const before = intro.heard_from ? intro.heard_from.split(", ") : [];
  const etcBefore = before.find((h) => h.startsWith(`${HEARD_ETC}:`));
  const etcRef = useRef<HTMLInputElement>(null);
  // 접어 두고 누르면 펼쳐요 (2026-12-31 Vella: 스크롤 짧게). 고른 것은 접힌 줄에 보이고, 안 고르고 저장하면 저절로 펼쳐져요.
  const [heard, setHeard] = useState<string[]>(before.map((h) => (h === etcBefore ? HEARD_ETC : h)));
  const [open, setOpen] = useState(false);
  useEffect(() => { if (state.error?.includes("어떻게 알고")) setOpen(true); }, [state]);
  const row = "flex min-h-[42px] cursor-pointer items-center gap-2.5 px-1 text-sm text-sky-ink has-[:checked]:font-bold";
  const box = "h-[18px] w-[18px] shrink-0 accent-[#2f8fc7]";
  return (
    <form ref={ref} onSubmit={keep(action)} className="mt-3">
      <div className="grid grid-cols-2 gap-2">
        {/* 신청서에서 받아요. 번호가 없는 학생에게만 */}
        {!intro.phone && <label className="col-span-2 text-xs text-[#5b88a6]">휴대폰 번호 <span className="opacity-60">(같은 이름 학생을 구분할 때 써요)</span><input name="phone" defaultValue={intro.phone} placeholder="010-1234-5678" inputMode="numeric" autoComplete="tel" className={field} /></label>}
        <label className="text-xs text-[#5b88a6]">이전 토익 점수<input name="prev_score" defaultValue={intro.prev_score} placeholder="예: 처음이에요 / 550" className={field} /></label>
        <label className="text-xs text-[#5b88a6]">목표 점수<input name="target_score" defaultValue={intro.target_score} placeholder="예: 750" className={field} /></label>
        <label className="text-xs text-[#5b88a6]">시험 예정<input name="exam_month" defaultValue={intro.exam_month} placeholder="예: 12월" className={field} /></label>
        <label className="text-xs text-[#5b88a6]">학교 / 직장 <span className="opacity-60">(선택)</span><input name="affiliation" defaultValue={intro.affiliation} placeholder="예: 부산대 4학년" className={field} /></label>
        <label className="col-span-2 text-xs text-[#5b88a6]">인스타 아이디 <span className="opacity-60">(선택)</span><input name="instagram" defaultValue={intro.instagram} placeholder="@아이디" className={field} /></label>
        <label className="col-span-2 text-xs text-[#5b88a6]">Vella쌤에게 한마디 <span className="opacity-60">(선택)</span><input name="message" defaultValue={intro.message} placeholder="예: LC가 너무 약해요 ㅠㅠ" className={field} /></label>
      </div>
      <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)} className="group mt-2 rounded-xl border-2 border-[#d9edf9] bg-[#f9fdff]">
        <summary className="flex min-h-[46px] cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-sm text-sky-ink [&::-webkit-details-marker]:hidden">
          <span className="shrink-0 font-bold">벨라토익을 어떻게 알고 왔나요?</span>
          <span className={`flex min-w-0 items-center gap-1 text-[13px] ${heard.length ? "font-bold text-sky-deep" : "text-[#5b88a6]"}`}><span className="truncate">{heard.length ? `${heard[0]}${heard.length > 1 ? ` 외 ${heard.length - 1}` : ""}` : "고르기"}</span><svg viewBox="0 0 12 12" aria-hidden className="h-3 w-3 shrink-0 transition-transform group-open:rotate-180"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
        </summary>
        <div className="px-2 pb-2" onChange={(e) => setHeard([...e.currentTarget.querySelectorAll<HTMLInputElement>("input[name=heard]:checked")].map((x) => x.value))}>
          {/* 한 줄에 하나씩 세로로 · 기타는 바로 적어요 (적으면 저절로 체크) (2026-12-31 Vella) */}
          <div className="divide-y divide-[#e6f1f8] border-t border-[#e6f1f8]">
            {HEARD_FROM.map((h) => (
              <label key={h} className={row}><input type="checkbox" name="heard" value={h} defaultChecked={before.includes(h)} className={box} />{h}</label>
            ))}
            <div className={row}>
              <label className="flex shrink-0 cursor-pointer items-center gap-2.5"><input ref={etcRef} type="checkbox" name="heard" value={HEARD_ETC} defaultChecked={!!etcBefore} className={box} />{HEARD_ETC}</label>
              <input name="heard_etc" aria-label="기타: 어떻게 알게 됐는지" defaultValue={etcBefore ? etcBefore.slice(HEARD_ETC.length + 2).replace(/^-$/, "") : ""} onInput={(e) => { if (e.currentTarget.value.trim() && etcRef.current) etcRef.current.checked = true; }} placeholder="직접 적어 주세요" maxLength={40} className="min-w-0 flex-1 border-b-2 border-[#d9edf9] bg-transparent px-1 py-1 text-base text-sky-ink outline-none focus:border-sky-deep sm:text-sm" />
            </div>
          </div>
        </div>
      </details>
      {state.error && !(heard.length > 0 && state.error.includes("어떻게 알고")) && <p className="mt-2 text-sm font-bold text-red-600">{state.error}</p>}
      {state.ok && <p className="mt-2 text-sm font-bold text-emerald-600">{state.ok}</p>}
      <button disabled={pending} className="mt-2.5 block w-full rounded-[14px] bg-sky-deep py-2.5 font-jua text-base text-white shadow-[0_3px_0_#1f6f9d] disabled:opacity-50">
        {pending ? "저장 중…" : "저장하기"}
      </button>
    </form>
  );
}
