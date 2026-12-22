"use client";

import { useEffect, useState } from "react";
import Icon from "@/components/Icon";
import { stageQuestions, stagesOf, starsFor, vocaStoreKey, type VocaItem, type VocaQuestion } from "@/lib/vocaGame";

// 단어 게임 (2026-12-09 Vella): DAY를 고르고 → 10단어 스테이지를 4지선다로 → 틀린 문제는 끝에 다시 → 별 1~3개.
// 기록(스테이지별 별)은 이 기기에만 남겨요. 규칙은 lib/vocaGame.ts.
type Day = { no: number; name?: string; items: VocaItem[] }; // name = 특별 게임(답안 표로 만든 게임 · 2026-12-22 Vella)
type Play = { day: number; stage: number; queue: VocaQuestion[]; total: number; done: number; mistakes: number; streak: number; wrong: VocaItem[]; picked: string | null; tried: string | null };

const Stars = ({ n, size = 18 }: { n: number; size?: number }) => (
  <span className="inline-flex gap-0.5">{[1, 2, 3].map((i) => <Icon key={i} name="star" size={size} className={i <= n ? "" : "opacity-25 grayscale"} />)}</span>
);

const storeId = (d: Day) => (d.name ? `set-${d.name}` : d.no);
const labelOf = (d: Day | undefined, no: number) => d?.name ?? `DAY ${no}`;

export default function VocaGame({ cohort, days, today, readOnly }: { cohort: string; days: Day[]; today: number; readOnly?: boolean }) {
  const [stars, setStars] = useState<Record<string, number>>({});
  const [play, setPlay] = useState<Play | null>(null);
  const [result, setResult] = useState<{ day: number; stage: number; stars: number; mistakes: number; wrong: VocaItem[] } | null>(null);

  useEffect(() => {
    const got: Record<string, number> = {};
    try {
      for (const d of days) stagesOf(d.items).forEach((_, s) => { const v = Number(localStorage.getItem(vocaStoreKey(cohort, storeId(d), s))); if (v > 0) got[`${d.no}:${s}`] = v; });
    } catch { /* 기록을 못 읽어도 게임은 돼요 */ }
    setStars(got);
  }, [cohort, days]);

  const start = (day: number, stage: number) => {
    const d = days.find((x) => x.no === day);
    const list = d ? stagesOf(d.items)[stage] : null;
    if (!d || !list) return;
    const queue = stageQuestions(list, d.items, Date.now());
    setResult(null);
    setPlay({ day, stage, queue, total: queue.length, done: 0, mistakes: 0, streak: 0, wrong: [], picked: null, tried: null });
    window.scrollTo({ top: 0 });
  };

  const choose = (opt: string) => {
    if (!play || play.picked) return;
    const q = play.queue[0];
    const ok = opt === q.answer;
    // 처음 틀리면 답을 바로 보여주지 않고 한 번 더 골라요 (2026-12-15 Vella). 틀린 횟수(별)는 문제마다 한 번만 세요.
    if (!ok && !play.tried) {
      setPlay({
        ...play,
        tried: opt,
        mistakes: play.mistakes + 1,
        streak: 0,
        wrong: play.wrong.some(([w]) => w === q.word) ? play.wrong : [...play.wrong, [q.word, q.meaning]],
      });
      return;
    }
    setPlay({ ...play, picked: opt, streak: ok && !play.tried ? play.streak + 1 : 0 });
  };

  const next = () => {
    if (!play || !play.picked) return;
    const [q, ...rest] = play.queue;
    const ok = play.picked === q.answer;
    // 틀린 문제는 보기 순서를 섞어 맨 뒤에 다시
    const d = days.find((x) => x.no === play.day)!;
    const again = ok ? rest : [...rest, stageQuestions([[q.word, q.meaning]], d.items, Date.now())[0]];
    if (again.length === 0) {
      const got = starsFor(play.mistakes);
      const key = `${play.day}:${play.stage}`;
      if (!readOnly && got > (stars[key] ?? 0)) {
        try { localStorage.setItem(vocaStoreKey(cohort, storeId(d), play.stage), String(got)); } catch { /* 저장이 안 돼도 결과는 보여요 */ }
        setStars((s) => ({ ...s, [key]: got }));
      }
      setResult({ day: play.day, stage: play.stage, stars: got, mistakes: play.mistakes, wrong: play.wrong });
      setPlay(null);
      return;
    }
    setPlay({ ...play, queue: again, done: play.done + (ok ? 1 : 0), picked: null, tried: null });
  };

  // ── 문제 화면 ──
  if (play) {
    const q = play.queue[0];
    const answered = play.picked !== null;
    const ok = play.picked === q.answer;
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => setPlay(null)} className="shrink-0 text-sm text-slate-400 underline underline-offset-2">그만하기</button>
          <div className="h-3 flex-1 overflow-hidden rounded-full bg-[#e6f4fc]"><i className="block h-full rounded-full bg-gradient-to-r from-[#79c6ef] to-[#4cc38a] transition-all" style={{ width: `${Math.round((play.done / play.total) * 100)}%` }} /></div>
          <span className="shrink-0 font-jua text-sm text-sky-ink">{play.done}/{play.total}</span>
        </div>
        <p className="text-center text-sm text-slate-500">{labelOf(days.find((x) => x.no === play.day), play.day)} · {play.stage + 1}스테이지{play.streak >= 3 && <b className="ml-2 text-[#e5484d]">{play.streak}연속 정답!</b>}</p>

        <div className="rounded-[24px] bg-white px-5 py-8 text-center shadow-[0_3px_0_#cfe6f5]">
          <p className="text-sm text-[#7aa3bd]">{q.dir === "meaning" ? "이 단어의 뜻은?" : "이 뜻의 영어 단어는?"}</p>
          <p className={`mt-2 break-keep font-jua text-sky-ink ${q.prompt.length > 14 ? "text-2xl" : "text-4xl"}`}>{q.prompt}</p>
        </div>

        <div className="grid gap-2.5">
          {q.options.map((opt) => {
            const isAnswer = opt === q.answer;
            const mine = opt === play.picked;
            const tone = !answered
              ? opt === play.tried
                ? "border-[#ff9a9e] bg-[#fff1f1] text-[#c53a3f] line-through opacity-70"
                : "border-[#cfe6f5] bg-white text-sky-ink shadow-[0_4px_0_#cfe6f5] active:translate-y-1 active:shadow-none"
              : isAnswer
                ? "border-[#4cc38a] bg-[#e8f8ef] text-[#1c7a4f] shadow-[0_4px_0_#4cc38a]"
                : mine || opt === play.tried
                  ? "border-[#ff9a9e] bg-[#fff1f1] text-[#c53a3f] shadow-[0_4px_0_#ff9a9e]"
                  : "border-slate-200 bg-white text-slate-400";
            return (
              <button key={opt} type="button" disabled={answered || opt === play.tried} onClick={() => choose(opt)} className={`w-full rounded-2xl border-2 px-4 py-3.5 text-left text-[17px] font-bold break-keep transition ${tone}`}>
                {opt}
              </button>
            );
          })}
        </div>

        {!answered && play.tried && (
          <p className="rounded-2xl bg-[#fff8dc] px-4 py-3 text-center font-jua text-lg text-[#8a6a00]">아쉬워요 · 한 번 더 골라 보세요!</p>
        )}
        {answered && (
          <div className={`rounded-2xl px-4 py-3 ${ok ? "bg-[#e8f8ef]" : "bg-[#fff1f1]"}`}>
            <p className={`font-jua text-lg ${ok ? "text-[#1c7a4f]" : "text-[#c53a3f]"}`}>{ok ? (play.tried ? "두 번째에 맞혔어요!" : "정답이에요!") : "아쉬워요 · 조금 뒤에 다시 나와요"}</p>
            <p className="mt-0.5 text-sm text-slate-700"><b>{q.word}</b> · {q.meaning}</p>
            <button type="button" onClick={next} className="btn mt-3 block w-full">계속</button>
          </div>
        )}
      </div>
    );
  }

  // ── 결과 화면 ──
  if (result) {
    const d = days.find((x) => x.no === result.day);
    const hasNext = d ? result.stage + 1 < stagesOf(d.items).length : false;
    return (
      <div className="space-y-4 text-center">
        <div className="rounded-[24px] bg-white px-5 py-8 shadow-[0_3px_0_#cfe6f5]">
          <Icon name="trophy" size={64} />
          <p className="mt-2 font-jua text-2xl text-sky-ink">{labelOf(d, result.day)} · {result.stage + 1}스테이지 완료!</p>
          <p className="mt-3"><Stars n={result.stars} size={34} /></p>
          <p className="mt-2 text-sm text-slate-600">{result.mistakes === 0 ? "한 번도 안 틀렸어요. 완벽해요!" : `${result.mistakes}번 틀렸어요. 아래 단어를 한 번 더 봐요.`}</p>
        </div>
        {result.wrong.length > 0 && (
          <ul className="space-y-1.5 rounded-2xl bg-[#fff8dc] p-3 text-left text-sm">
            {result.wrong.map(([w, m]) => <li key={w} className="flex gap-2 rounded-xl bg-white px-3 py-2"><b className="text-sky-ink">{w}</b><span className="text-slate-600">{m}</span></li>)}
          </ul>
        )}
        <div className="grid gap-2">
          {hasNext && <button type="button" onClick={() => start(result.day, result.stage + 1)} className="btn block w-full">다음 스테이지</button>}
          <button type="button" onClick={() => start(result.day, result.stage)} className="btn-ghost block w-full">한 번 더 하기</button>
          <button type="button" onClick={() => setResult(null)} className="text-sm text-slate-500 underline underline-offset-2">목록으로</button>
        </div>
      </div>
    );
  }

  // ── DAY 목록 ──
  const total = days.reduce((n, d) => n + stagesOf(d.items).length * 3, 0);
  const mine = Object.values(stars).reduce((a, b) => a + b, 0);
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between rounded-2xl bg-white px-4 py-3 shadow-[0_2px_0_#d5ecf9]">
        <span className="text-sm text-slate-600">모은 별</span>
        <span className="flex items-center gap-1.5 font-jua text-xl text-sky-ink"><Icon name="star" size={24} />{mine} <span className="text-sm font-normal text-slate-400">/ {total}</span></span>
      </div>
      {days.some((d) => d.name) && <p className="px-1 pt-1 font-jua text-sm text-[#7aa3bd]">특별 게임 · 빈칸 채우기 표</p>}
      {[...days.filter((d) => d.name).sort((a, b) => b.no - a.no), ...days.filter((d) => !d.name).sort((a, b) => b.no - a.no)].map((d, idx, all) => {
        const stages = stagesOf(d.items);
        return (
          <div key={d.no} className="space-y-3">
          {!d.name && idx > 0 && all[idx - 1].name && <p className="px-1 pt-1 font-jua text-sm text-[#7aa3bd]">단어일기</p>}
          <section className={`rounded-[20px] bg-white px-4 py-3.5 shadow-[0_2px_0_#d5ecf9] ${d.no === today ? "ring-2 ring-[#ffd23f]" : ""}`}>
            <p className="flex items-center gap-2 font-jua text-lg text-sky-ink">
              {d.name ?? `단어일기 DAY ${d.no}`}
              {d.no === today && <span className="rounded-full bg-[#ffd23f] px-2 py-0.5 text-xs text-[#5a3b00]">오늘 외울 단어</span>}
              <span className="ml-auto text-xs font-normal text-slate-400">{d.items.length}{d.name ? "개" : "단어"}</span>
            </p>
            <div className="mt-2.5 grid grid-cols-3 gap-2">
              {stages.map((_, s) => {
                const got = stars[`${d.no}:${s}`] ?? 0;
                return (
                  <button key={s} type="button" onClick={() => start(d.no, s)} className={`rounded-2xl border-2 px-2 py-2.5 text-center transition active:translate-y-0.5 ${got ? "border-[#4cc38a] bg-[#e8f8ef]" : "border-[#cfe6f5] bg-[#f3f9fd]"}`}>
                    <b className="block font-jua text-[15px] text-sky-ink">{s + 1}스테이지</b>
                    <span className="mt-1 block"><Stars n={got} size={15} /></span>
                  </button>
                );
              })}
            </div>
          </section>
          </div>
        );
      })}
    </div>
  );
}
