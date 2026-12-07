"use client";

import { useRef, useState, useTransition } from "react";
import { submitStudyProof } from "@/app/actions";
import { shrink } from "../HomeworkUpload";
import Icon from "@/components/Icon";

// 조 스터디(조장이 대표로) / 셀프 스터디(혼자 · 조원 칸 없음)를 먼저 골라요 — selfDefault = 불라방 · 오전 속성반
// 스터디 인증 올리기: 날짜 고르기 → 사진 1장(휴대폰에서 줄여서 보내요) → 스터디한 범위 → 함께한 조원 → 막힌 문제 번호(선택) → 올리기
export default function StudyForm({ appId, days, done, defaultDay, selfDefault }: { appId: string; days: { day: string; label: string }[]; done: Record<string, { stuck: string; members: string; scope: string; self: boolean }>; defaultDay: string; selfDefault: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [day, setDay] = useState(defaultDay);
  const [files, setFiles] = useState<File[]>([]);
  const [stuck, setStuck] = useState(done[defaultDay]?.stuck ?? "");
  const [members, setMembers] = useState(done[defaultDay]?.members ?? "");
  const [scope, setScope] = useState(done[defaultDay]?.scope ?? "");
  const [self, setSelf] = useState(done[defaultDay]?.self ?? selfDefault);
  const [error, setError] = useState("");
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pending, start] = useTransition();
  const had = !!done[day];
  const pick = (d: string) => { setDay(d); setStuck(done[d]?.stuck ?? ""); setMembers(done[d]?.members ?? ""); setScope(done[d]?.scope ?? ""); setSelf(done[d]?.self ?? selfDefault); setFiles([]); setOk(false); setError(""); };

  async function send() {
    setError(""); setOk(false);
    if (files.length === 0 && !had) return setError("스터디 사진을 골라 주세요.");
    if (!scope.trim()) return setError("스터디한 범위를 적어 주세요.");
    setBusy(true);
    try {
      const fd = new FormData();
      fd.set("app_id", appId); fd.set("day", day); fd.set("stuck", stuck); fd.set("members", members); fd.set("scope", scope); fd.set("self", self ? "1" : "0");
      for (const f of files) fd.append("photo", await shrink(f), "study.jpg");
      start(async () => {
        const res = await submitStudyProof(fd);
        if (res?.error) return setError(res.error);
        setOk(true); setFiles([]);
      });
    } catch {
      setError("사진을 읽지 못했어요. 다른 사진으로 다시 올려 주세요.");
    } finally {
      setBusy(false);
    }
  }
  const working = busy || pending;
  return (
    <section className="card space-y-4">
      <div>
        <div className="grid grid-cols-2 gap-2">
          {[{ v: false, t: "조 스터디", s: "조장이 대표로 올려요" }, { v: true, t: "셀프 스터디", s: "혼자 했어요" }].map((o) => (
            <button key={o.t} type="button" aria-pressed={self === o.v} onClick={() => setSelf(o.v)} className={`rounded-2xl px-3 py-2.5 text-center ${self === o.v ? "bg-sky-deep text-white" : "bg-sky-soft text-sky-ink"}`}>
              <b className="block font-jua">{o.t}</b><span className="text-xs">{o.s}</span>
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-xs text-slate-500">{self ? "수업 전 조 스터디에 함께하지 못했다면 혼자 스터디하고 여기에 올려요." : "수업 전 30분 조 스터디는 조마다 하나만 올리면 돼요."}</p>
      </div>
      <div>
        <p className="label">1. 스터디한 날</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {days.map((d) => (
            <button key={d.day} type="button" aria-pressed={d.day === day} onClick={() => pick(d.day)} className={`rounded-full px-3 py-1.5 text-sm font-bold ${d.day === day ? "bg-sky-deep text-white" : "bg-sky-soft text-sky-ink"}`}>
              {d.label}{done[d.day] && <span className="ml-1">✓</span>}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="label">2. 스터디 사진 <span className="font-body text-xs font-normal text-slate-500">· 1장{had ? " · 새로 고르면 예전 사진과 바뀌어요" : ""}</span></p>
        <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { const f = [...(e.target.files ?? [])].slice(0, 1); e.target.value = ""; setFiles(f); setOk(false); }} />
        <button type="button" onClick={() => input.current?.click()} className="mt-1.5 flex w-full items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-sky-main bg-white px-3 py-4 font-jua text-sky-ink">
          <Icon name="camera" size={22} />{files.length ? "사진을 골랐어요 · 다시 고르기" : had ? "사진 바꾸기 (그대로 두려면 건너뛰기)" : "사진 고르기"}
        </button>
        <p className="mt-1 text-xs text-slate-500">{self ? "답 단서를 적은 교재를 찍어 주세요." : "답 단서를 적은 교재나 스터디하는 모습을 찍어 주세요."}</p>
      </div>
      <div>
        <label className="label" htmlFor="scope">3. 스터디한 범위 <span className="font-body text-xs font-normal text-slate-500">· 어디부터 어디까지 했는지</span></label>
        <input id="scope" className="input mt-1.5" placeholder="예: TEST 25 · 101~130번" maxLength={60} value={scope} onChange={(e) => setScope(e.target.value)} />
      </div>
      {!self && <div>
        <label className="label" htmlFor="members">4. 함께한 조원 <span className="font-body text-xs font-normal text-slate-500">· 이름을 적어 주세요</span></label>
        <input id="members" className="input mt-1.5" placeholder="예: 김벨라, 이토익, 박서면" maxLength={120} value={members} onChange={(e) => setMembers(e.target.value)} />
      </div>}
      <div>
        <label className="label" htmlFor="stuck">{self ? 4 : 5}. 막힌 문제 번호 <span className="font-body text-xs font-normal text-slate-500">· 없으면 비워 두세요</span></label>
        <input id="stuck" className="input mt-1.5" inputMode="text" placeholder="예: 105, 112, 118" maxLength={120} value={stuck} onChange={(e) => setStuck(e.target.value)} />
        <p className="mt-1 text-xs text-slate-500">{self ? "혼자 풀기 어려웠던 문제 번호를 적으면 쌤이 수업에서 풀어 드려요." : "조원 모두 어렵거나 풀이가 엇갈린 문제 번호를 적으면 쌤이 수업에서 풀어 드려요."}</p>
      </div>
      <button type="button" onClick={send} disabled={working} className="btn w-full !py-3 disabled:opacity-60">{working ? "올리는 중…" : had ? "스터디 인증 고치기" : "스터디 인증 올리기"}</button>
      {ok && <p className="text-center font-jua text-emerald-600">스터디 인증 완료! 수고했어요 :)</p>}
      {error && <p className="text-center text-sm font-bold text-red-600">{error}</p>}
    </section>
  );
}
