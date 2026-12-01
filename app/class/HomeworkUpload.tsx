"use client";

import { useRef, useState, useTransition } from "react";
import { submitHomeworkPhotos } from "@/app/actions";
import Icon from "@/components/Icon";

// 숙제 사진 올리기 (2026-12-01): 휴대폰에서 사진을 작게 줄여서(긴 쪽 1400px · JPEG) 보내요 → 용량·전송량을 아껴요.
// 한 번에 3장까지. 다시 올리면 예전 사진은 지워지고 새 사진으로 바뀌어요.
const MAX = 3;

async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions).catch(() => createImageBitmap(file));
  const scale = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.72));
  if (!blob) throw new Error("shrink");
  return blob;
}

export default function HomeworkUpload({ appId, day, again = false }: { appId: string; day: string; again?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, start] = useTransition();

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const files = [...(e.target.files ?? [])];
    e.target.value = "";
    if (files.length === 0) return;
    if (files.length > MAX) return setError(`사진은 한 번에 ${MAX}장까지 올릴 수 있어요.`);
    setError("");
    setBusy(true);
    try {
      const fd = new FormData();
      fd.set("app_id", appId);
      fd.set("day", day);
      for (const f of files) fd.append("photo", await shrink(f), "hw.jpg");
      start(async () => {
        const res = await submitHomeworkPhotos(fd);
        if (res?.error) setError(res.error);
      });
    } catch {
      setError("사진을 읽지 못했어요. 다른 사진으로 다시 올려 주세요.");
    } finally {
      setBusy(false);
    }
  }

  const working = busy || pending;
  return (
    <div>
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={onPick} />
      <button
        type="button"
        disabled={working}
        onClick={() => input.current?.click()}
        className={again
          ? "rounded-full px-3 py-1 text-xs text-[#a7741a]/80 underline underline-offset-2"
          : "block w-full rounded-2xl bg-[#ffd23f] px-3 py-[13px] text-center font-jua text-lg text-[#5a3b00] shadow-[0_4px_0_#e0b400] disabled:opacity-60"}
      >
        {working ? "올리는 중…" : again ? "사진 다시 올리기" : <><Icon name="camera" size={22} className="mr-1" />숙제 사진 올리기</>}
      </button>
      {!again && <p className="mt-1.5 text-center text-xs text-[#a7741a]">사진 {MAX}장까지 · 올리면 별 스티커를 받아요</p>}
      {error && <p className="mt-1.5 text-center text-xs font-bold text-red-600">{error}</p>}
    </div>
  );
}
