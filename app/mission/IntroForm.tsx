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
  const [etc, setEtc] = useState(!!etcBefore);
  const chip = "flex cursor-pointer items-center gap-1.5 rounded-xl border-2 border-[#d9edf9] bg-[#f9fdff] px-2.5 py-2 text-[13px] text-sky-ink has-[:checked]:border-sky-deep has-[:checked]:bg-[#e6f4fc] has-[:checked]:font-bold";
  return (
    <form ref={ref} onSubmit={keep(action)} className="mt-3">
      <div className="grid grid-cols-2 gap-2">
        {/* 신청서에서 받아요. 번호가 없는 학생에게만 */}
        {!intro.phone && <label className="col-span-2 text-xs text-[#5b88a6]">휴대폰 번호 <span className="opacity-60">(같은 이름 학생 구분 · 수업 연락에만 써요)</span><input name="phone" defaultValue={intro.phone} placeholder="010-1234-5678" inputMode="numeric" autoComplete="tel" className={field} /></label>}
        <label className="text-xs text-[#5b88a6]">이전 토익 점수<input name="prev_score" defaultValue={intro.prev_score} placeholder="예: 처음이에요 / 550" className={field} /></label>
        <label className="text-xs text-[#5b88a6]">목표 점수<input name="target_score" defaultValue={intro.target_score} placeholder="예: 750" className={field} /></label>
        <label className="text-xs text-[#5b88a6]">시험 예정<input name="exam_month" defaultValue={intro.exam_month} placeholder="예: 12월" className={field} /></label>
        <label className="text-xs text-[#5b88a6]">학교 / 직장 <span className="opacity-60">(선택)</span><input name="affiliation" defaultValue={intro.affiliation} placeholder="예: 부산대 4학년" className={field} /></label>
        <label className="col-span-2 text-xs text-[#5b88a6]">인스타 아이디 <span className="opacity-60">(선택)</span><input name="instagram" defaultValue={intro.instagram} placeholder="@아이디" className={field} /></label>
        <label className="col-span-2 text-xs text-[#5b88a6]">Vella쌤에게 한마디 <span className="opacity-60">(선택)</span><input name="message" defaultValue={intro.message} placeholder="예: LC가 너무 약해요 ㅠㅠ" className={field} /></label>
      </div>
      <fieldset className="mt-3">
        <legend className="text-xs text-[#5b88a6]">벨라토익을 어떻게 알고 왔나요? <span className="opacity-60">(모두 골라 주세요)</span></legend>
        <div className="mt-1 grid grid-cols-2 gap-1.5">
          {HEARD_FROM.map((h) => (
            <label key={h} className={chip}><input type="checkbox" name="heard" value={h} defaultChecked={before.includes(h)} className="h-4 w-4 shrink-0 accent-[#2f8fc7]" />{h}</label>
          ))}
          <label className={chip}><input type="checkbox" name="heard" value={HEARD_ETC} checked={etc} onChange={(e) => setEtc(e.target.checked)} className="h-4 w-4 shrink-0 accent-[#2f8fc7]" />{HEARD_ETC}</label>
        </div>
        {etc && <input name="heard_etc" defaultValue={etcBefore ? etcBefore.slice(HEARD_ETC.length + 2).replace(/^-$/, "") : ""} placeholder="어떻게 알게 됐는지 한 줄로 적어 주세요" maxLength={40} className={field} />}
      </fieldset>
      {state.error && <p className="mt-2 text-sm font-bold text-red-600">{state.error}</p>}
      {state.ok && <p className="mt-2 text-sm font-bold text-emerald-600">{state.ok}</p>}
      <button disabled={pending} className="mt-2.5 block w-full rounded-[14px] bg-sky-deep py-2.5 font-jua text-base text-white shadow-[0_3px_0_#1f6f9d] disabled:opacity-50">
        {pending ? "저장 중…" : "저장하기"}
      </button>
    </form>
  );
}
