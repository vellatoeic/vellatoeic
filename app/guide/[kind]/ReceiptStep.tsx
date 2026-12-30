"use client";

// 신청서 맨 위 'YBM 수강증 올리기': 사진을 휴대폰에서 줄여 보내고, 서버가 읽은 반을 신청서에 알려줘요.
import { useEffect, useRef, useState } from "react";
import { readReceiptAction, type ReceiptResult } from "@/app/receiptActions";
import { KINDS, slotLabel, type Kind } from "@/lib/config";
import { classTextWithLevel } from "@/lib/receipt/classes";
import ReceiptHowTo from "./ReceiptHowTo";

// 휴대폰 캡처를 가로 1600px 이하 JPEG로 줄여요 (Vercel 업로드 한도 4.5MB 안, 글자는 또렷하게)
async function shrink(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / bmp.width, 3400 / bmp.height);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.9));
    if (blob) return blob;
  } catch {
    // 줄이지 못하면 원본을 보내요 (JPG·PNG만)
  }
  return file;
}

export default function ReceiptStep({ kind, result, onResult, menu, sample }: { sample?: ReceiptResult; kind: Kind; result: ReceiptResult | null; onResult: (r: ReceiptResult | null) => void; menu?: string | null }) {
  const [reading, setReading] = useState(false);
  const [slow, setSlow] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [warning, setWarning] = useState(false);
  const [fails, setFails] = useState(0); // 이 화면에서 못 읽은 횟수 (3번째부터, 우리 수강증으로 보일 때만 카톡 버튼)
  const inputRef = useRef<HTMLInputElement>(null);
  // 수강증을 읽으면 이름·수강반·수강 시간이 맞는지 한 번 더 확인하는 창 (잘못 등록하면 수강에 차질이 생겨요)
  const [confirming, setConfirming] = useState(false);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function pick(file: File | undefined) {
    if (!file) return;
    onResult(null);
    setPreview(URL.createObjectURL(file));
    setReading(true);
    const slowTimer = setTimeout(() => setSlow(true), 10_000);
    try {
      const blob = await shrink(file);
      const fd = new FormData();
      fd.set("receipt", new File([blob], blob.type === "image/jpeg" ? "receipt.jpg" : file.name, { type: blob.type || file.type }));
      let r = await readReceiptAction(fd);
      // 한꺼번에 몰리면 잠깐 뒤 자동으로 다시 보내요 (최대 2번 더, 마지막에도 안 되면 선생님 확인)
      for (let again = 1; r.busy && again <= 2; again++) {
        await new Promise((ok) => setTimeout(ok, 2000 + Math.random() * 6000));
        if (again === 2) fd.set("last", "1");
        r = await readReceiptAction(fd);
      }
      onResult(r);
      if (r.status === "match" && !(r.kind === "online" && kind === "onsite")) setConfirming(true);
      if (r.notReceipt || r.status === "reject") { setWarning(true); setFails((n) => n + 1); } // 다른 화면을 올렸어요 → 경고 창
    } catch {
      onResult({ status: "error", message: "수강증을 보내지 못했어요. 잠시 뒤 다시 올려 주세요.", classes: [], kind: null });
    } finally {
      clearTimeout(slowTimer);
      setSlow(false);
      setReading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  const other: Kind = kind === "onsite" ? "online" : "onsite";
  const wrongPage = result?.status === "match" && result.kind === "online" && kind === "onsite";
  const tone = !result ? "" : result.status === "match" && !wrongPage ? "border-emerald-300 bg-emerald-50" : result.status === "reject" || result.status === "error" || wrongPage ? "border-sky-main bg-sky-soft" : "border-[#f2e2b8] bg-[#fff9ec]";

  return (
    <div className="space-y-3">
      <p className="flex items-center gap-2 font-jua text-xl text-sky-ink"><span className="grid h-7 w-7 place-items-center rounded-full bg-sky-deep text-sm text-white">1</span>YBM 수강증 올리기 <span className="font-body text-sm font-normal text-slate-400">(필수)</span></p>
      <p className="text-[15px] leading-relaxed text-slate-600">
        YBM 앱·홈페이지의 <b className="text-sky-ink">수강증 화면(파란 카드)</b>을 캡처해서 올려 주세요. 반·과정·시간·수강 월이 자동으로 채워져요.
      </p>
      {sample && !result && (
        <button type="button" onClick={() => { onResult(sample); setConfirming(true); }} className="w-full rounded-2xl border-2 border-amber-300 bg-amber-50 p-3 text-sm font-bold text-amber-800">관리자용 · 예시 수강증으로 다음 화면 보기</button>
      )}
      <ReceiptHowTo menu={menu} open={!(result?.status === "match")} />

      <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
      <div className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-sky-main p-4">
        {preview && <img src={preview} alt="올린 수강증" className="h-20 w-14 shrink-0 rounded-lg object-cover object-top" />}
        <div className="flex-1">
          {reading ? (
            <p className="text-sm font-bold text-sky-ink" aria-live="polite">
              수강증을 읽고 있어요… 보통 10초 안에 끝나요. 화면을 닫지 말고 기다려 주세요.
              {slow && <span className="mt-1 block font-normal text-slate-500">여러 명이 한꺼번에 올리면 차례대로 읽어요. 길어도 1분 안에 끝나요.</span>}
            </p>
          ) : (
            <button type="button" onClick={() => inputRef.current?.click()} className="btn-ghost w-full !py-2">
              {result ? "다른 사진 다시 올리기" : "수강증 사진 고르기"}
            </button>
          )}
        </div>
      </div>

      {result && !reading && (
        <div className={`space-y-2 rounded-2xl border-2 p-4 ${tone}`} aria-live="polite">
          {result.status === "match" && !wrongPage ? (
            <>
              <p className="font-jua text-lg text-emerald-800">수강증을 확인했어요</p>
              {result.classes.map((c, i) => (
                <p key={c.cohort} className="font-bold text-slate-800">{classTextWithLevel(c)}{result.kind ? ` · ${KINDS[result.kind].short}` : ""}
                  {result.schedules?.[i] && <span className="block text-sm font-semibold text-sky-ink">{result.schedules[i]}</span>}</p>
              ))}
              <p className="text-xs text-slate-600">아래 반·과정·시간이 수강증대로 채워졌어요.</p>
            </>
          ) : wrongPage ? (
            <>
              <p className="font-bold text-sky-ink">이 수강증은 {KINDS.online.short} 수강증이에요. {KINDS.online.short} 신청서에서 신청해 주세요.</p>
              <a href={`/guide/${other}`} className="btn inline-block !py-2 text-center">{KINDS.online.short} 신청서로 가기</a>
            </>
          ) : (
            <p className={`text-sm font-bold ${result.status === "reject" || result.status === "error" ? "text-sky-ink" : "text-[#6b5420]"}`}>{result.message}</p>
          )}
        </div>
      )}

      {/* 수강증이 아닌 화면을 올렸을 때 (2026-12-01 Vella: 엉뚱한 화면으로 인증하는 학생이 있어요) */}
      {warning && result && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center" role="alertdialog" aria-modal="true" aria-label="수강증 화면 확인">
          <div className="max-h-[calc(90vh/var(--z,1))] w-full max-w-md space-y-4 overflow-y-auto rounded-3xl bg-white p-6 shadow-xl">
            <p className="font-jua text-center text-2xl text-sky-ink">수강증을 찾지 못했어요</p>
            <p className="text-center text-sm text-slate-600">올린 사진에서 수강증 카드(수강생 · 강사 · 수강시간)가 보이지 않아요.</p>
            <p className="note text-center">
              다른 화면으로 신청하면 반 확인이 늦어져<br />수업·교재 준비에 차질이 생길 수 있어요.
            </p>
            <div className="space-y-1.5 rounded-2xl bg-sky-soft p-4 text-sm text-slate-700">
              <p className="font-bold text-sky-ink">이렇게 다시 올려 주세요</p>
              <p>1. YBM어학원 앱·홈페이지 → {menu || "내 수강 정보"}</p>
              <p>2. <b>벨라토익 수강증(파란 카드)</b>을 눌러요</p>
              <p>3. <b>수강생 · 강사 · 수강시간</b>이 한 화면에 보이게 캡처해요</p>
            </div>
            {result.status !== "reject" && <p className="text-center text-xs text-slate-500">마이페이지 · 결제 내역 · 수강 신청 화면은 수강증이 아니에요.</p>}
            <button type="button" onClick={() => { setWarning(false); onResult(null); setPreview(null); }} className="btn w-full">수강증 다시 올릴게요</button>
            {fails >= 3 && result.channel && (
              <a href={result.channel} target="_blank" rel="noreferrer" className="block rounded-2xl bg-[#fee500] py-2.5 text-center text-sm font-bold text-[#3c1e1e]">수강증이 맞는데도 안 되면 카톡 문의</a>
            )}
            <p className="text-center text-xs text-slate-400">수강증이 확인돼야 교재 신청을 할 수 있어요.</p>
          </div>
        </div>
      )}

      {confirming && result?.status === "match" && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center" role="dialog" aria-modal="true" aria-label="수강증 내용 확인">
          <div className="max-h-[calc(90vh/var(--z,1))] w-full max-w-md space-y-4 overflow-y-auto rounded-3xl bg-white p-6 shadow-xl">
            <p className="font-jua text-center text-2xl text-sky-ink">수강증 내용이 맞나요?</p>
            <p className="rounded-2xl bg-sky-deep px-2 py-4 text-center font-bold leading-relaxed text-white">
              {/* 두 줄 모두 한 줄에 딱, 양끝도 같게: 상자 폭 = 더 긴 줄, 짧은 줄은 양끝 맞춤(글꼴·휴대폰이 달라도 항상 같아요) */}
              <span className="mx-auto block w-fit">
                <span className="block whitespace-nowrap text-[clamp(12px,3.9vw,17px)] [text-align-last:justify]">잘못 등록하면 수강에 차질이 생길 수 있어요.</span>
                <span className="block whitespace-nowrap text-[clamp(9.9px,3.2vw,13.9px)] font-medium [text-align-last:justify]">이름 · 수강반 · 수강 시간을 꼼꼼히 확인해 주세요!</span>
              </span>
            </p>
            <dl className="space-y-2 rounded-2xl bg-sky-soft p-4 text-[15px]">
              <div className="grid grid-cols-[5rem_1fr] gap-2"><dt className="text-slate-500">수강생</dt><dd className="font-jua text-xl text-sky-ink">{result.receiptName ?? "수강증에서 이름을 못 읽었어요"}</dd></div>
              {result.classes.map((c, i) => (
                <div key={c.cohort} className="space-y-2 border-t border-sky-main/40 pt-2 first:border-0 first:pt-0">
                  <div className="grid grid-cols-[5rem_1fr] gap-2"><dt className="text-slate-500">수강반</dt><dd className="font-bold text-slate-800">{classTextWithLevel(c).split(" · ").slice(0, -1).join(" · ")}{result.kind ? ` · ${KINDS[result.kind].short}` : ""}</dd></div>
                  <div className="grid grid-cols-[5rem_1fr] gap-2"><dt className="text-slate-500">수강 시간</dt><dd className="font-jua text-xl text-sky-deep">{slotLabel(c, c.slot)}</dd></div>
                  {result.schedules?.[i] && <div className="grid grid-cols-[5rem_1fr] gap-2"><dt className="text-slate-500">수업 기간</dt><dd className="text-slate-700">{result.schedules[i]}</dd></div>}
                </div>
              ))}
            </dl>
            <p className="text-center text-xs text-slate-500">YBM에서 등록한 내용과 하나라도 다르면 [다시 올릴게요]를 눌러 주세요.</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => { setConfirming(false); onResult(null); setPreview(null); }} className="btn-ghost">다시 올릴게요</button>
              <button type="button" onClick={() => setConfirming(false)} className="btn">모두 맞아요</button>
            </div>
          </div>
        </div>
      )}

      <p className="text-xs text-slate-500">수강증 사진은 반 확인에만 써요. 자동으로 확인되면 제출할 때 바로 지우고, 선생님 확인이 필요한 사진도 확인 7일 뒤 지워요.</p>
    </div>
  );
}
