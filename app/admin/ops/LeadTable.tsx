"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import CopyText from "../CopyText";
import { saveLead } from "@/app/actions";
import { LEAD_STATUS, leadCopyText, type Lead, type LeadStatus } from "@/lib/ops";
import { phoneLabel } from "@/lib/profile";

const TYPES = { special: "특강 비수강생", signup: "가입만 함" } as const;
const VIA: Record<string, string> = { kakao: "카카오", google: "구글" };
const day = (iso: string | null) => (iso ? `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}` : "-");
const TONE: Record<LeadStatus, string> = { todo: "bg-slate-100 text-slate-600", contacted: "bg-amber-100 text-amber-800", joined: "bg-emerald-100 text-emerald-700", pass: "bg-slate-200 text-slate-500" };

// 잠재 고객 명단: 종류 · 상태 칩으로 골라 보고, 줄마다 상태를 누르고 메모를 남겨요. 번호 복사는 소식 동의한 사람만.
export default function LeadTable({ leads }: { leads: Lead[] }) {
  const [rows, setRows] = useState(leads);
  const [type, setType] = useState<"all" | Lead["type"]>("all");
  const [status, setStatus] = useState<"all" | LeadStatus>("all");
  const [newsOnly, setNewsOnly] = useState(false);
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState("");
  const inType = useMemo(() => rows.filter((l) => type === "all" || l.type === type), [rows, type]);
  const shown = inType.filter((l) => (status === "all" || l.status === status) && (!newsOnly || l.news) && (!q.trim() || `${l.name} ${l.phone ?? ""} ${l.note}`.includes(q.trim())));
  const chip = (on: boolean) => `rounded-full px-3 py-1.5 text-sm font-bold ${on ? "bg-sky-deep text-white" : "bg-sky-soft text-sky-ink hover:bg-[#d9eefb]"}`;
  const save = async (l: Lead, patch: Partial<Pick<Lead, "status" | "note">>) => {
    const next = { ...l, ...patch };
    setRows((all) => all.map((x) => (x.account_id === l.account_id ? next : x)));
    const res = await saveLead(l.account_id, next.status, next.note);
    setMsg(res.error ?? "");
    if (res.error) setRows((all) => all.map((x) => (x.account_id === l.account_id ? l : x)));
  };
  const copy = leadCopyText(shown, phoneLabel);
  const copyCount = shown.filter((l) => l.news && l.phone).length;

  return (
    <div className="mt-3 space-y-3">
      <div className="flex flex-wrap gap-1.5">
        <button type="button" onClick={() => setType("all")} className={chip(type === "all")}>전체 {rows.length}</button>
        {(Object.keys(TYPES) as Lead["type"][]).map((t) => (
          <button key={t} type="button" onClick={() => setType(t)} className={chip(type === t)}>{TYPES[t]} {rows.filter((l) => l.type === t).length}</button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="button" onClick={() => setStatus("all")} className={chip(status === "all")}>모든 상태 {inType.length}</button>
        {(Object.keys(LEAD_STATUS) as LeadStatus[]).map((s) => (
          <button key={s} type="button" onClick={() => setStatus(s)} className={chip(status === s)}>{LEAD_STATUS[s]} {inType.filter((l) => l.status === s).length}</button>
        ))}
        <label className="ml-1 inline-flex items-center gap-1 text-sm text-sky-ink"><input type="checkbox" checked={newsOnly} onChange={(e) => setNewsOnly(e.target.checked)} className="h-4 w-4" />소식 동의만</label>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="이름 · 번호 · 메모로 찾기" className="input !w-56 !py-1.5 text-sm" />
        <CopyText text={copy} label={`소식 동의한 ${copyCount}명 이름·번호 복사`} />
        <span className="text-xs text-slate-500">보이는 {shown.length}명 중 소식 받기에 동의하고 번호가 있는 사람만 복사돼요.</span>
      </div>
      {msg && <p className="text-sm font-bold text-red-600">{msg}</p>}
      {shown.length === 0 ? (
        <p className="rounded-xl bg-[#f3f9fd] px-3 py-3 text-sm text-slate-500">여기에 해당하는 사람이 없어요.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="text-left text-xs text-slate-500">
                <th className="py-1.5 pr-2">이름</th><th className="pr-2">종류</th><th className="pr-2">연락처</th><th className="pr-2">가입 · 최근 접속</th><th className="pr-2">상태</th><th>메모</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((l) => (
                <tr key={l.account_id} className="border-t border-[#e6f4fc] align-top">
                  <td className="py-2 pr-2">
                    <b className="text-sky-ink">{l.name}</b>
                    <span className="block text-xs text-slate-500">{l.via.map((v) => VIA[v] ?? v).join(" · ")}</span>
                  </td>
                  <td className="py-2 pr-2">
                    {TYPES[l.type]}
                    {l.specials.map((s) => <span key={s} className="block text-xs text-slate-500">{s}</span>)}
                  </td>
                  <td className="py-2 pr-2">
                    {l.phone ? phoneLabel(l.phone) : <span className="text-slate-400">번호 없음</span>}
                    <span className={`mt-0.5 block w-fit rounded-full px-1.5 py-0.5 text-[11px] ${l.news ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{l.news ? "소식 동의" : "동의 없음"}</span>
                  </td>
                  <td className="py-2 pr-2 text-xs text-slate-600">{day(l.since)} 가입<span className="block">최근 {day(l.last_login)}</span></td>
                  <td className="py-2 pr-2">
                    {l.joinedCohort ? (
                      <span className={`inline-block rounded-full px-2 py-1 text-xs font-bold ${TONE.joined}`}>
                        {Number(l.joinedCohort.slice(5, 7))}월 등록함{l.appId && <Link href={`/admin/students/${l.appId}`} className="ml-1 underline">보기</Link>}
                      </span>
                    ) : (
                      <span className="flex flex-wrap gap-1">
                        {(Object.keys(LEAD_STATUS) as LeadStatus[]).map((s) => (
                          <button key={s} type="button" onClick={() => save(l, { status: s })} className={`rounded-full px-2 py-1 text-xs font-bold ${l.status === s ? `${TONE[s]} ring-2 ring-sky-deep` : "bg-white text-slate-400 ring-1 ring-slate-200 hover:text-slate-600"}`}>{LEAD_STATUS[s]}</button>
                        ))}
                      </span>
                    )}
                  </td>
                  <td className="py-2">
                    <input defaultValue={l.note} maxLength={200} placeholder="예) 12/20 특강 뒤 1월 등록 문의" onBlur={(e) => { const v = e.target.value.trim(); if (v !== l.note) save(l, { note: v }); }} className="input !py-1.5 text-sm" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-slate-500">상태는 누르면 바로 저장되고, 메모는 칸 밖을 누르면 저장돼요. 등록한 사람은 자동으로 &lsquo;등록함&rsquo;이 돼요.</p>
    </div>
  );
}
