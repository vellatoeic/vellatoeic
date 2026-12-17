"use client";
// 파일 직접 올리기 칸 (자료실 자료 · LC 음원 공통): 제목 + 파일 → 비공개 보관함으로 바로 올려요 (진행 막대)
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { finishUpload, startUpload } from "@/app/fileUploadActions";
import { sizeLabel, UPLOAD_EXTS, UPLOAD_MAX, uploadOk } from "@/lib/uploadRules";

export default function UploadForm({ kind, cohort, book, course, titlePlaceholder }: { kind: "files" | "audio" | "special"; cohort: string; book?: string; course?: string; titlePlaceholder: string }) {
  const router = useRouter();
  const pick = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [pct, setPct] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({});

  const put = (url: string, f: File) => new Promise<boolean>((done) => {
    const x = new XMLHttpRequest();
    x.open("PUT", url);
    x.setRequestHeader("content-type", f.type || "application/octet-stream");
    x.setRequestHeader("x-upsert", "true");
    x.upload.onprogress = (e) => { if (e.lengthComputable) setPct(Math.round((e.loaded / e.total) * 100)); };
    x.onload = () => done(x.status >= 200 && x.status < 300);
    x.onerror = () => done(false);
    x.send(f);
  });

  async function send() {
    if (!file || pct !== null) return;
    if (!title.trim()) return setMsg({ error: "제목을 입력해 주세요." });
    if (!uploadOk(file.name, file.size)) return setMsg({ error: `올릴 수 있는 파일은 ${UPLOAD_EXTS.join(" · ")} (하나에 ${sizeLabel(UPLOAD_MAX)}까지)예요.` });
    setMsg({}); setPct(0);
    try {
      const up = await startUpload(kind, cohort, file.name, file.size);
      if ("error" in up) return setMsg(up);
      if (!(await put(up.url, file))) return setMsg({ error: "파일을 올리지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요. (50MB가 넘는 파일이 계속 안 되면 알려 주세요)" });
      const res = await finishUpload({ kind, cohort, path: up.path, title, fileName: file.name, book, course });
      setMsg(res);
      if ("ok" in res) { setTitle(""); setFile(null); if (pick.current) pick.current.value = ""; router.refresh(); }
    } catch { setMsg({ error: "올리는 중에 문제가 생겼어요. 다시 눌러 주세요." }); } finally { setPct(null); }
  }

  return (
    <div className="space-y-2 rounded-2xl bg-sky-soft/60 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={titlePlaceholder} maxLength={60} className="input !w-auto min-w-0 flex-1 !py-2" aria-label="제목" />
        <input ref={pick} type="file" accept={UPLOAD_EXTS.map((x) => `.${x}`).join(",")} onChange={(e) => { const f = e.target.files?.[0] ?? null; setFile(f); setMsg({}); if (f && !title.trim()) setTitle(f.name.replace(/\.[A-Za-z0-9]{1,5}$/, "").slice(0, 60)); }} className="min-w-0 max-w-full text-sm file:mr-2 file:rounded-full file:border-0 file:bg-white file:px-3 file:py-1.5 file:font-bold file:text-sky-ink" aria-label="파일 고르기" />
        <button type="button" onClick={send} disabled={!file || pct !== null} className="btn !py-2 !text-sm disabled:opacity-50">{pct !== null ? `올리는 중 ${pct}%` : "올리기"}</button>
      </div>
      {pct !== null && <div className="h-2 overflow-hidden rounded-full bg-white"><div className="h-full bg-sky-deep" style={{ width: `${pct}%` }} /></div>}
      {file && pct === null && <p className="text-xs text-slate-500">{file.name} · {sizeLabel(file.size)}</p>}
      {msg.error && <p className="text-sm font-bold text-red-500">{msg.error}</p>}
      {msg.ok && <p className="text-sm font-bold text-emerald-600">{msg.ok}</p>}
      <p className="text-xs text-slate-500">파일은 사이트의 비공개 보관함에 저장돼요. {kind === "special" ? "특강 신청자가" : "조건이 맞는 수강생이"} 누를 때마다 5분짜리 주소로만 열려요. 올리는 동안 이 화면을 닫지 마세요.</p>
    </div>
  );
}
