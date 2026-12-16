"use client";

// 2회차 특강: 네이버 후기 캡처를 올리면 서버가 글자를 읽어 확인하고, 통과하면 신청이 열려요. 캡처는 선생님이 볼 수 있게 특강 3일 뒤까지만 보관해요.
import { useRef, useState } from "react";
import { submitSpecialReview } from "@/app/specialReviewActions";
import ReviewHowTo from "./ReviewHowTo";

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
    // 줄이지 못하면 원본을 보내요
  }
  return file;
}

export default function ReviewUpload({ eventId, onPass, reviewUrl }: { eventId: string; onPass: () => void; reviewUrl?: string }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const ref = useRef<HTMLInputElement>(null);

  async function pick(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setMsg("");
    try {
      const blob = await shrink(file);
      const fd = new FormData();
      fd.set("event_id", eventId);
      fd.set("review", new File([blob], "review.jpg", { type: blob.type || file.type }));
      const r = await submitSpecialReview(fd);
      setMsg(r.message);
      if (r.ok) onPass();
    } catch {
      setMsg("캡처를 보내지 못했어요. 잠시 뒤 다시 올려 주세요.");
    } finally {
      setBusy(false);
      if (ref.current) ref.current.value = "";
    }
  }

  return (
    <div className="space-y-2 rounded-2xl border-2 border-dashed border-sky-main bg-white p-4">
      <p className="font-jua text-lg text-sky-ink">후기를 남기면 무료 특강을 들을 수 있어요</p>
      <p className="text-sm leading-relaxed text-slate-600">네이버에 벨라토익 후기를 남겨 주시면 이번 특강을 무료로 들을 수 있어요. <b className="text-sky-ink">내가 쓴 후기 화면을 캡처</b>해서 올리면 바로 신청이 열려요. 학원 이름과 후기 글이 함께 보이게 캡처해 주세요.</p>
      <ReviewHowTo url={reviewUrl} />
      <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
      <button type="button" disabled={busy} onClick={() => ref.current?.click()} className="btn-ghost w-full !py-2">{busy ? "후기를 확인하고 있어요… (5~10초)" : "후기 캡처 올리기"}</button>
      {msg && <p className="text-sm font-bold text-red-600" aria-live="polite">{msg}</p>}
      <p className="text-xs text-slate-500">올린 캡처는 선생님만 보고, 특강 3일 뒤 자동으로 지워요.</p>
    </div>
  );
}
