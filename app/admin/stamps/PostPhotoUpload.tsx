"use client";

import { useRef, useState, useTransition } from "react";
import { addHomeworkPostPhotos } from "@/app/actions";

// 숙제 글에 사진 붙이기 (2026-12-01): 고른 사진을 줄여서(긴 쪽 1800px · JPEG) 바로 올려요. 글 [숙제 저장]과 따로 저장돼요.
const MAX = 4;

async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions).catch(() => createImageBitmap(file));
  const scale = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.8));
  if (!blob) throw new Error("shrink");
  return blob;
}

export default function PostPhotoUpload({ cohort, course, day, count }: { cohort: string; course: "start" | "solve"; day: string; count: number }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, start] = useTransition();
  const left = MAX - count;

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const files = [...(e.target.files ?? [])];
    e.target.value = "";
    if (files.length === 0) return;
    if (files.length > left) return setError(`사진은 숙제마다 ${MAX}장까지예요. (${left}장 더 올릴 수 있어요)`);
    setError("");
    setBusy(true);
    try {
      const fd = new FormData();
      fd.set("cohort", cohort);
      fd.set("course", course);
      fd.set("day", day);
      for (const f of files) fd.append("photo", await shrink(f), "post.jpg");
      start(async () => {
        const res = await addHomeworkPostPhotos(fd);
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
    <span>
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={onPick} />
      <button type="button" disabled={working || left <= 0} onClick={() => input.current?.click()} className="rounded-full bg-sky-soft px-3 py-1.5 text-sm font-bold text-sky-ink disabled:opacity-50">
        {working ? "올리는 중…" : left <= 0 ? `사진 ${MAX}장 다 찼어요` : "사진 붙이기"}
      </button>
      {error && <span className="ml-2 text-xs font-bold text-red-600">{error}</span>}
    </span>
  );
}
