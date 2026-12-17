"use client";
// 파일 직접 올리기 칸 (자료실 자료 · LC 음원 · 특강 자료 공통): 파일을 여러 개 고르거나 끌어다 놓기 → 비공개 보관함으로 바로 올려요 (진행 막대)
// 2026-12-17 Vella: 한 번에 여러 개 · 끌어다 놓기. 제목은 파일마다 따로(파일 이름에서 자동 · 고칠 수 있음) — 예전처럼 제목 하나가 다른 파일에 붙는 일이 없게.
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { finishUpload, startUpload } from "@/app/fileUploadActions";
import { sizeLabel, UPLOAD_EXTS, UPLOAD_MAX, uploadOk } from "@/lib/uploadRules";

type Item = { key: string; file: File; title: string; state: "wait" | "up" | "done" | "fail"; pct: number; note?: string };
const titleOf = (name: string) => name.replace(/\.[A-Za-z0-9]{1,5}$/, "").slice(0, 60);

export default function UploadForm({ kind, cohort, book, course, titlePlaceholder }: { kind: "files" | "audio" | "special"; cohort: string; book?: string; course?: string; titlePlaceholder: string }) {
  const router = useRouter();
  const pick = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({});
  const patch = (key: string, p: Partial<Item>) => setItems((list) => list.map((x) => (x.key === key ? { ...x, ...p } : x)));

  function add(files: FileList | File[] | null) {
    const list = [...(files ?? [])];
    if (list.length === 0 || busy) return;
    const bad = list.filter((f) => !uploadOk(f.name, f.size));
    const good = list.filter((f) => uploadOk(f.name, f.size));
    setMsg(bad.length ? { error: `올릴 수 없는 파일은 뺐어요: ${bad.map((f) => f.name).join(", ")} (${UPLOAD_EXTS.join(" · ")} · 하나에 ${sizeLabel(UPLOAD_MAX)}까지)` } : {});
    setItems((old) => {
      const kept = old.filter((x) => x.state !== "done"); // 다 올린 줄은 치우고 새로
      const fresh = good.filter((f) => !kept.some((x) => x.file.name === f.name && x.file.size === f.size)); // 같은 파일을 두 번 넣지 않게
      return [...kept, ...fresh.map((f, i) => ({ key: `${Date.now()}-${i}-${f.name}`, file: f, title: titleOf(f.name), state: "wait" as const, pct: 0 }))];
    });
    if (pick.current) pick.current.value = "";
  }

  const put = (url: string, f: File, onPct: (n: number) => void) => new Promise<boolean>((done) => {
    const x = new XMLHttpRequest();
    x.open("PUT", url);
    x.setRequestHeader("content-type", f.type || "application/octet-stream");
    x.setRequestHeader("x-upsert", "true");
    x.upload.onprogress = (e) => { if (e.lengthComputable) onPct(Math.round((e.loaded / e.total) * 100)); };
    x.onload = () => done(x.status >= 200 && x.status < 300);
    x.onerror = () => done(false);
    x.send(f);
  });

  async function send() {
    const todo = items.filter((x) => x.state === "wait" || x.state === "fail");
    if (todo.length === 0 || busy) return;
    if (todo.some((x) => !x.title.trim())) return setMsg({ error: "제목이 빈 파일이 있어요. 제목을 적어 주세요." });
    setMsg({}); setBusy(true);
    let ok = 0;
    // 하나씩 차례로 올려요 (순서 = 목록 순서)
    for (const it of todo) {
      patch(it.key, { state: "up", pct: 0, note: undefined });
      try {
        const up = await startUpload(kind, cohort, it.file.name, it.file.size);
        if ("error" in up) { patch(it.key, { state: "fail", note: up.error }); continue; }
        if (!(await put(up.url, it.file, (n) => patch(it.key, { pct: n })))) { patch(it.key, { state: "fail", note: "올리지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요. (50MB가 넘는 파일이 계속 안 되면 알려 주세요)" }); continue; }
        const res = await finishUpload({ kind, cohort, path: up.path, title: it.title, fileName: it.file.name, book, course });
        if ("error" in res) { patch(it.key, { state: "fail", note: res.error }); continue; }
        patch(it.key, { state: "done", pct: 100 }); ok += 1;
      } catch { patch(it.key, { state: "fail", note: "올리는 중에 문제가 생겼어요. 다시 눌러 주세요." }); }
    }
    setBusy(false);
    const failed = todo.length - ok;
    setMsg(failed ? { error: `${ok}개 올렸고 ${failed}개는 못 올렸어요. 빨간 줄을 확인하고 [올리기]를 다시 눌러 주세요.` } : { ok: `${ok}개를 올렸어요.` });
    if (ok > 0) router.refresh();
  }

  const left = items.filter((x) => x.state === "wait" || x.state === "fail").length;
  return (
    <div className="space-y-2 rounded-2xl bg-sky-soft/60 p-3">
      <div
        onDragOver={(e) => { e.preventDefault(); if (!busy) setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}
        className={`rounded-2xl border-2 border-dashed p-4 text-center text-sm ${over ? "border-sky-deep bg-white" : "border-sky-main/60 bg-white/60"}`}
      >
        <p className="font-bold text-sky-ink">파일을 여기로 끌어다 놓거나</p>
        <button type="button" onClick={() => pick.current?.click()} disabled={busy} className="btn-ghost mt-2 !py-2 !text-sm disabled:opacity-50">파일 고르기 (여러 개 가능)</button>
        <input ref={pick} type="file" multiple accept={UPLOAD_EXTS.map((x) => `.${x}`).join(",")} onChange={(e) => add(e.target.files)} className="hidden" aria-label="파일 고르기" />
      </div>
      {items.length > 0 && (
        <ul className="space-y-1.5">
          {items.map((x) => (
            <li key={x.key} className={`rounded-xl bg-white p-2 text-sm ${x.state === "fail" ? "ring-1 ring-red-300" : ""}`}>
              <div className="flex flex-wrap items-center gap-2">
                <input value={x.title} onChange={(e) => patch(x.key, { title: e.target.value })} disabled={busy || x.state === "done"} placeholder={titlePlaceholder} maxLength={60} className="input !w-auto min-w-0 flex-1 !py-1.5 !text-sm" aria-label={`${x.file.name} 제목`} />
                <span className={`shrink-0 text-xs font-bold ${x.state === "done" ? "text-emerald-600" : x.state === "fail" ? "text-red-500" : x.state === "up" ? "text-sky-deep" : "text-slate-400"}`}>{x.state === "done" ? "올림" : x.state === "fail" ? "실패" : x.state === "up" ? `${x.pct}%` : "대기"}</span>
                {!busy && x.state !== "done" && <button type="button" onClick={() => setItems((l) => l.filter((y) => y.key !== x.key))} className="shrink-0 text-xs text-slate-500 underline">빼기</button>}
              </div>
              <p className="mt-1 truncate text-xs text-slate-500">{x.file.name} · {sizeLabel(x.file.size)}</p>
              {x.state === "up" && <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-sky-soft"><div className="h-full bg-sky-deep" style={{ width: `${x.pct}%` }} /></div>}
              {x.note && <p className="mt-1 text-xs font-bold text-red-500">{x.note}</p>}
            </li>
          ))}
        </ul>
      )}
      {items.length > 0 && <button type="button" onClick={send} disabled={left === 0 || busy} className="btn w-full !py-2 !text-sm disabled:opacity-50">{busy ? "올리는 중이에요…" : left > 0 ? `${left}개 올리기` : "모두 올렸어요"}</button>}
      {msg.error && <p className="text-sm font-bold text-red-500">{msg.error}</p>}
      {msg.ok && <p className="text-sm font-bold text-emerald-600">{msg.ok}</p>}
      <p className="text-xs text-slate-500">제목은 파일 이름으로 자동으로 들어가요(고칠 수 있어요). 파일은 사이트의 비공개 보관함에 저장돼요. {kind === "special" ? "특강 신청자가" : "조건이 맞는 수강생이"} 누를 때마다 5분짜리 주소로만 열려요. 올리는 동안 이 화면을 닫지 마세요.</p>
    </div>
  );
}
