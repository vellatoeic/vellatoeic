"use client";

import { useRef, useState, useTransition } from "react";
import { submitHomeworkPhotos } from "@/app/actions";
import Icon from "@/components/Icon";

// 숙제 사진 올리기 (2026-12-01): 휴대폰에서 사진을 작게 줄여서(긴 쪽 1400px · JPEG) 보내요 → 용량·전송량을 아껴요.
// 장수는 그날 숙제 글의 '제출하기' 수만큼(3~8장, lib/homeworkFormat.ts photoLimit). 다시 올리면 예전 사진은 지워지고 새 사진으로 바뀌어요.
// 한 번에 보내는 용량은 4MB까지라, 여러 장이라 커지면 한 번 더 줄여서 보내요.
const BUDGET = 3.4 * 1024 * 1024;

export async function shrink(file: File, side = 1400, quality = 0.72): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions).catch(() => createImageBitmap(file));
  const scale = Math.min(1, side / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", quality));
  if (!blob) throw new Error("shrink");
  return blob;
}

export default function HomeworkUpload({ appId, day, again = false, max = 3 }: { appId: string; day: string; again?: boolean; max?: number }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, start] = useTransition();

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const files = [...(e.target.files ?? [])];
    e.target.value = "";
    if (files.length === 0) return;
    if (files.length > max) return setError(`사진은 한 번에 ${max}장까지 올릴 수 있어요.`);
    setError("");
    setBusy(true);
    try {
      const fd = new FormData();
      fd.set("app_id", appId);
      fd.set("day", day);
      let blobs = await Promise.all(files.map((f) => shrink(f)));
      if (blobs.reduce((n, b) => n + b.size, 0) > BUDGET) blobs = await Promise.all(files.map((f) => shrink(f, 1100, 0.6)));
      if (blobs.reduce((n, b) => n + b.size, 0) > BUDGET) { setBusy(false); return setError("사진 용량이 커요. 장수를 줄여 다시 올려 주세요."); }
      for (const b of blobs) fd.append("photo", b, "hw.jpg");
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
      {!again && <p className="mt-1.5 text-center text-xs text-[#a7741a]">사진 {max}장까지 · 올리면 별 스티커를 받아요</p>}
      {error && <p className="mt-1.5 text-center text-xs font-bold text-red-600">{error}</p>}
    </div>
  );
}
