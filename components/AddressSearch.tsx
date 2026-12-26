"use client";

import { useEffect, useRef, useState } from "react";

// 카카오 우편번호 검색을 새 창이 아니라 이 화면 안에 펼쳐요.
// 새 창으로 열면 휴대폰(홈 화면 앱 · 앱 안 브라우저)에서 돌아올 때 신청서가 처음으로 돌아가는 일이 있었어요.
type Picked = { zonecode: string; roadAddress: string; jibunAddress: string; buildingName: string };
type Postcode = { embed: (el: HTMLElement, o?: { autoClose?: boolean }) => void };
type PostcodeWindow = Window & { daum?: { Postcode: new (o: { oncomplete: (d: Picked) => void; width: string; height: string }) => Postcode } };
const SRC = "https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js";

export default function AddressSearch({ value, onPick, onManual }: { value: string; onPick: (zip: string, base: string) => void; onManual: () => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const pick = useRef(onPick);
  useEffect(() => { pick.current = onPick; });

  // 칸이 화면에 그려진 뒤에 검색 화면을 넣어요
  useEffect(() => {
    const el = box.current;
    const w = window as PostcodeWindow;
    if (!open || !el || !w.daum?.Postcode) return;
    el.innerHTML = "";
    new w.daum.Postcode({
      oncomplete: (d) => {
        pick.current(d.zonecode, (d.roadAddress || d.jibunAddress) + (d.buildingName ? ` (${d.buildingName})` : ""));
        setOpen(false);
      },
      width: "100%",
      height: "100%",
    }).embed(el, { autoClose: false });
    el.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [open]);

  function show() {
    const w = window as PostcodeWindow;
    if (w.daum?.Postcode) return setOpen(true);
    const script = document.createElement("script");
    script.src = SRC;
    script.onload = () => setOpen(true);
    script.onerror = onManual;
    document.head.appendChild(script);
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <input readOnly value={value} placeholder="주소 검색을 눌러 주세요" onClick={show} className="input flex-1 bg-slate-50" />
        <button type="button" onClick={show} className="btn-ghost shrink-0 !py-2">주소 검색</button>
      </div>
      {open && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between px-3 py-2 text-sm font-bold text-slate-600">
            <span>주소를 찾아 눌러 주세요</span>
            <button type="button" onClick={() => setOpen(false)} className="text-sky-deep">닫기</button>
          </div>
          <div ref={box} className="h-[420px] w-full" />
        </div>
      )}
      <button type="button" onClick={onManual} className="text-xs text-slate-500 underline">주소 검색이 안 되나요? 직접 입력하기</button>
    </div>
  );
}
