"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { addPhotoComment, removePhotoComment } from "@/app/actions";

// 숙제 사진 검사 (2026-12-02 Vella: 게임하듯 한 장씩 넘겨 보고, 사진의 한 부분을 눌러 코멘트)
// ← → 키 또는 큰 버튼으로 넘기고, 사진을 누르면 그 자리에 번호 핀 + 코멘트 칸이 생겨요. 학생은 자기 사진에서 같은 번호 핀과 코멘트를 봐요.
export type ReviewItem = { key: string; appId: string; day: string; path: string; url: string; name: string; klass: string; slot: string; n: number; of: number };
export type Pin = { id: string; x: number; y: number; body: string };
const QUICK = ["참 잘했어요!", "오답 이유를 한 줄 더 써 보기", "해석을 끝까지 써 보기", "글씨를 조금 더 또렷하게"];

export default function Reviewer({ items, pins: initial }: { items: ReviewItem[]; pins: Record<string, Pin[]> }) {
  const [i, setI] = useState(0);
  const [pins, setPins] = useState(initial);
  const [draft, setDraft] = useState<{ x: number; y: number } | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [seen, setSeen] = useState<Set<number>>(new Set([0]));
  const [pending, start] = useTransition();
  const box = useRef<HTMLDivElement>(null);
  const item = items[i];
  const go = useCallback((d: number) => {
    setDraft(null); setText(""); setError("");
    setI((v) => { const next = Math.min(items.length - 1, Math.max(0, v + d)); setSeen((s) => new Set(s).add(next)); return next; });
  }, [items.length]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "TEXTAREA") return;
      if (e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); go(1); }
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);
  if (!item) return <p className="card text-center text-slate-500">이 날 사진으로 낸 숙제가 아직 없어요.</p>;
  const mine = pins[item.path] ?? [];

  function onTap(e: React.MouseEvent<HTMLDivElement>) {
    const r = box.current!.getBoundingClientRect();
    setDraft({ x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) });
    setError("");
  }
  function save(body: string) {
    if (!draft) return;
    const at = draft;
    start(async () => {
      const res = await addPhotoComment(item.appId, item.day, item.path, at.x, at.y, body);
      if ("error" in res) return setError(res.error);
      setPins((p) => ({ ...p, [item.path]: [...(p[item.path] ?? []), { id: res.id, x: at.x, y: at.y, body: body.trim() }] }));
      setDraft(null); setText("");
    });
  }
  function remove(id: string) {
    start(async () => {
      await removePhotoComment(id);
      setPins((p) => ({ ...p, [item.path]: (p[item.path] ?? []).filter((x) => x.id !== id) }));
    });
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
      <div className="space-y-2">
        {/* 진행: 몇 번째 / 전체 + 막대 */}
        <div className="flex items-center gap-3">
          <b className="font-jua text-xl text-sky-ink">{i + 1} <span className="text-base text-slate-400">/ {items.length}</span></b>
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-sky-soft"><i className="block h-full rounded-full bg-sky-deep transition-all" style={{ width: `${(seen.size / items.length) * 100}%` }} /></div>
          <span className="text-xs text-slate-500">{seen.size}장 봄</span>
        </div>
        <div ref={box} onClick={onTap} className="relative cursor-crosshair overflow-hidden rounded-2xl bg-slate-900/5 ring-1 ring-slate-200">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={item.url} alt={`${item.name} 숙제 사진`} className="block w-full select-none" draggable={false} />
          {mine.map((p, n) => <span key={p.id} className="absolute grid h-7 w-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-red-500 font-jua text-sm text-white shadow ring-2 ring-white" style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}>{n + 1}</span>)}
          {draft && <span className="absolute h-7 w-7 -translate-x-1/2 -translate-y-1/2 animate-pulse rounded-full border-[3px] border-red-500 bg-white/60" style={{ left: `${draft.x * 100}%`, top: `${draft.y * 100}%` }} />}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => go(-1)} disabled={i === 0} className="btn-ghost !py-3 disabled:opacity-40">← 이전</button>
          <button type="button" onClick={() => go(1)} disabled={i === items.length - 1} className="btn !py-3 disabled:opacity-40">다음 →</button>
        </div>
        <p className="text-center text-xs text-slate-400">키보드 ← → 로도 넘겨요 · 사진을 누르면 그 자리에 코멘트를 달 수 있어요</p>
      </div>

      <aside className="space-y-3 lg:sticky lg:top-20">
        <div className="card !p-4">
          <p className="font-jua text-2xl text-sky-ink">{item.name}</p>
          <p className="text-sm text-slate-500">{item.klass} · {item.slot}{item.of > 1 ? ` · 사진 ${item.n}/${item.of}` : ""}</p>
          <a href={`/admin/students/${item.appId}`} className="mt-1 inline-block text-xs font-bold text-sky-deep underline">학생 화면 열기</a>
        </div>
        {draft && (
          <div className="card space-y-2 !p-4">
            <p className="text-sm font-bold text-red-500">누른 자리에 코멘트 달기</p>
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} autoFocus maxLength={300} placeholder="예) 주어·동사를 먼저 표시해 보세요" className="input" />
            <div className="flex flex-wrap gap-1.5">{QUICK.map((q) => <button key={q} type="button" disabled={pending} onClick={() => save(q)} className="rounded-full bg-sky-soft px-2.5 py-1 text-xs font-bold text-sky-ink">{q}</button>)}</div>
            {error && <p className="text-xs font-bold text-red-600">{error}</p>}
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => { setDraft(null); setText(""); }} className="btn-ghost !py-2 text-sm">취소</button>
              <button type="button" disabled={pending || !text.trim()} onClick={() => save(text)} className="btn !py-2 !text-sm disabled:opacity-50">{pending ? "저장 중…" : "코멘트 저장"}</button>
            </div>
          </div>
        )}
        <div className="card space-y-2 !p-4">
          <p className="text-sm font-bold text-slate-500">이 사진의 코멘트 {mine.length}개</p>
          {mine.length === 0 ? <p className="text-sm text-slate-400">사진에서 피드백할 곳을 눌러 보세요.</p> : (
            <ol className="space-y-1.5">
              {mine.map((p, n) => (
                <li key={p.id} className="flex items-start gap-2 text-sm">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-red-500 font-jua text-[11px] text-white">{n + 1}</span>
                  <span className="min-w-0 flex-1 whitespace-pre-line break-words text-slate-700">{p.body}</span>
                  <button type="button" onClick={() => remove(p.id)} disabled={pending} className="shrink-0 text-xs text-slate-400 underline hover:text-red-500">지우기</button>
                </li>
              ))}
            </ol>
          )}
        </div>
      </aside>
    </div>
  );
}
