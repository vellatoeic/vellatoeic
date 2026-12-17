"use client";

// 녹음 숙제 (SQL 111 · 114, 2026-12-16 Vella): 사이트에서 바로 녹음 · 1번~4번 칸마다 하나씩 → 30초 이상이어야 제출 · 5분이 되면 저절로 멈춤 · 소리가 거의 없으면 다시 · 낸 뒤에도 다시 녹음해 바꿀 수 있어요.
// 녹음은 휴대폰 안에서만 만들어지고 [제출하기]를 눌러야 올라가요. 작은 파일은 서버 동작으로, 큰 파일은 보관함에 바로 올려요.
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { finishAudioUpload, startAudioUpload, submitHomeworkAudio } from "@/app/homeworkAudioActions";
import { REC_MAX_SECS, REC_MIN_SECS, REC_MIN_VOICE, recLabel } from "@/lib/homeworkFormat";
import Icon from "@/components/Icon";

const DIRECT_MAX = 3.5 * 1024 * 1024;
const LOUD = 0.004; // 이보다 크면 '소리가 난 순간' — 울림·소음 지우기를 꺼서 소리가 작게 잡히는 기기가 있어 낮게 잡아요(완전히 조용한 녹음만 거르기)
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
// m4a(AAC)를 먼저 골라요 (2026-12-17): webm 녹음은 길이 정보가 없어 아이폰·사파리에서 '로딩 중'만 뜨고 안 들려요. m4a는 어느 기기에서나 들려요(시험: 크롬 녹음 m4a = 길이 정상 · 맥 기본 재생기 인식, webm = 길이 Infinity · 인식 못 함). m4a를 못 만드는 기기만 예전처럼 webm
const pickType = () => ["audio/mp4;codecs=mp4a.40.2", "audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"].find((t) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(t)) ?? "";

type Phase = "idle" | "rec" | "paused" | "done" | "sending";

export default function HomeworkRecord({ appId, day, n, again = false }: { appId: string; day: string; n: number; again?: boolean }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("idle");
  const [secs, setSecs] = useState(0);
  const [level, setLevel] = useState(0);
  const [error, setError] = useState("");
  const [url, setUrl] = useState("");
  const [open, setOpen] = useState(!again);
  const rec = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const ctx = useRef<AudioContext | null>(null);
  const chunks = useRef<Blob[]>([]);
  const blob = useRef<Blob | null>(null);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  const meter = useRef({ ms: 0, last: 0, total: 0, loud: 0, peak: 0 });
  const lock = useRef<{ release: () => Promise<void> } | null>(null);

  function cleanup() {
    if (tick.current) clearInterval(tick.current);
    tick.current = null;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    ctx.current?.close().catch(() => {});
    ctx.current = null;
    lock.current?.release().catch(() => {});
    lock.current = null;
  }
  useEffect(() => () => { try { if (rec.current && rec.current.state !== "inactive") rec.current.stop(); } catch { /* 이미 멈춤 */ } cleanup(); }, []);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  async function begin() {
    setError("");
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return setError("이 브라우저에서는 녹음할 수 없어요. 사파리나 크롬으로 열어 주세요.");
    let s: MediaStream;
    try {
      s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } }); // 쉐도잉: 틀어 둔 음원 소리도 함께 녹음되게 울림·소음 지우기를 꺼요 (2026-12-16 Vella)
    } catch {
      return setError("마이크를 쓸 수 없어요. 브라우저의 마이크 허용을 켜고 다시 눌러 주세요. (카카오톡 안에서 열었다면 사파리나 크롬으로 열어 주세요)");
    }
    stream.current = s;
    const type = pickType();
    let r: MediaRecorder;
    try {
      r = new MediaRecorder(s, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 32000 });
    } catch {
      r = new MediaRecorder(s);
    }
    rec.current = r;
    chunks.current = [];
    blob.current = null;
    if (url) setUrl("");
    r.ondataavailable = (e) => { if (e.data.size > 0) chunks.current.push(e.data); };
    r.onstop = () => {
      const b = new Blob(chunks.current, { type: r.mimeType || type || "audio/webm" });
      blob.current = b;
      setUrl(URL.createObjectURL(b));
      setPhase("done");
      cleanup();
    };
    // 소리 크기 재기: 0.2초마다 (말한 시간 비율 · 화면의 소리 막대)
    let data: Float32Array<ArrayBuffer> | null = null;
    let an: AnalyserNode | null = null;
    try {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const c = new AC();
      ctx.current = c;
      an = c.createAnalyser();
      an.fftSize = 8192; // 약 0.17초 구간 — 0.2초마다 재니 거의 빠짐없이 들어요(짧은 구간만 보면 소리를 놓쳐요)
      c.createMediaStreamSource(s).connect(an);
      data = new Float32Array(an.fftSize);
      // 아이폰은 소리 재는 장치가 '멈춤'으로 시작해요 → 깨워요 (안 깨워지면 0만 나와서, 아래에서 '못 재는 기기'로 보고 검사를 건너뛰어요)
      if (c.state !== "running") c.resume().catch(() => {});
    } catch { /* 소리 막대 없이 녹음만 */ }
    meter.current = { ms: 0, last: Date.now(), total: 0, loud: 0, peak: 0 };
    try { lock.current = await (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request("screen") ?? null; } catch { /* 화면 켜 두기를 못 쓰는 기기 */ }
    r.start(1000);
    setSecs(0);
    setPhase("rec");
    tick.current = setInterval(() => {
      const m = meter.current, now = Date.now();
      if (rec.current?.state === "recording") {
        m.ms += now - m.last;
        m.total++;
        let rms = 1; // 소리를 못 재는 기기는 검사에서 빼요
        if (an && data) { an.getFloatTimeDomainData(data); let sum = 0; for (const v of data) sum += v * v; rms = Math.sqrt(sum / data.length); }
        if (rms > LOUD) m.loud++;
        if (rms > m.peak) m.peak = rms;
        setLevel(an ? Math.min(1, rms * 8) : 0.5);
        setSecs(Math.floor(m.ms / 1000));
        if (m.ms >= REC_MAX_SECS * 1000) finish();
      }
      m.last = now;
    }, 200);
  }
  function pause() { if (rec.current?.state === "recording") { rec.current.pause(); setPhase("paused"); setLevel(0); } }
  function resume() { if (rec.current?.state === "paused") { meter.current.last = Date.now(); rec.current.resume(); setPhase("rec"); } }
  function finish() { if (rec.current && rec.current.state !== "inactive") rec.current.stop(); }
  function reset() { try { if (rec.current && rec.current.state !== "inactive") { rec.current.onstop = null; rec.current.stop(); } } catch { /* 이미 멈춤 */ } cleanup(); blob.current = null; setUrl(""); setSecs(0); setPhase("idle"); setError(""); }

  // 빈 녹음(마이크가 꺼진 녹음)만 걸러요: 소리가 난 순간이 1초(5번)만 있어도 통과 — 기기마다 소리가 작게 잡혀 억울하게 막히는 일이 없게
  // 소리를 한 번도 못 잰 기기(측정값이 내내 0 — 아이폰에서 생겨요)는 빈 녹음 검사를 건너뛰어요: 멀쩡한 녹음이 막히는 것보다 나아요 (2026-12-17 아이폰 학생 제출 오류)
  const voice = () => { const m = meter.current; if (m.peak <= 0) return 1; const r = m.total > 0 ? m.loud / m.total : 0; return m.loud >= 5 ? Math.max(r, REC_MIN_VOICE) : r; };
  async function send() {
    const b = blob.current;
    if (!b) return;
    if (secs < REC_MIN_SECS) return setError(`녹음은 ${REC_MIN_SECS}초 이상이어야 해요.`);
    if (voice() < REC_MIN_VOICE) return setError("소리가 거의 녹음되지 않았어요. 마이크를 확인하고 다시 녹음해 주세요.");
    setError("");
    setPhase("sending");
    try {
      let res: { error?: string; ok?: true };
      if (b.size <= DIRECT_MAX) {
        const fd = new FormData();
        fd.set("app_id", appId); fd.set("day", day); fd.set("n", String(n)); fd.set("secs", String(secs)); fd.set("voice", String(voice()));
        fd.set("audio", new File([b], "rec", { type: b.type }));
        res = await submitHomeworkAudio(fd);
      } else {
        const up = await startAudioUpload(appId, day, n, b.type, secs, voice());
        if ("error" in up) res = up;
        else {
          const put = await fetch(up.url, { method: "PUT", headers: { "content-type": b.type.split(";")[0], "x-upsert": "true" }, body: b });
          res = put.ok ? await finishAudioUpload(appId, day, n, up.path, secs, voice()) : { error: "녹음을 올리지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요." };
        }
      }
      if (res.error) { setError(res.error); setPhase("done"); return; }
      reset();
      setOpen(false);
      router.refresh();
    } catch {
      setError("녹음을 올리지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.");
      setPhase("done");
    }
  }

  if (again && !open) return <button type="button" onClick={() => setOpen(true)} className="rounded-full px-3 py-1 text-xs text-[#a7741a]/80 underline underline-offset-2">다시 녹음하기</button>;
  const left = REC_MIN_SECS - secs;
  const big = "block w-full rounded-2xl bg-[#ffd23f] px-3 py-2.5 text-center font-jua text-base text-[#5a3b00] shadow-[0_3px_0_#e0b400] disabled:opacity-60";
  const small = "rounded-full bg-white px-3.5 py-2 text-sm font-bold text-[#a7741a] ring-1 ring-[#ffe58a]";
  return (
    <div className="w-full text-center">
      {phase === "idle" && (
        <>
          <button type="button" onClick={begin} className={big}><Icon name="headphones" size={20} className="mr-1" />{again ? `${n}번 다시 녹음 시작` : `${n}번 녹음 시작하기`}</button>
          {again && <p className="mt-1.5 text-xs text-[#a7741a]">새로 내면 전에 낸 {n}번 녹음은 바뀌어요</p>}
          {again && <button type="button" onClick={() => setOpen(false)} className="mt-1 text-xs text-slate-400 underline">닫기</button>}
        </>
      )}
      {(phase === "rec" || phase === "paused") && (
        <div className="rounded-2xl bg-[#fff8dc] px-3 py-3 ring-1 ring-[#ffe58a]">
          <p className="font-jua text-3xl tabular-nums text-[#5a3b00]">{phase === "rec" && <span className="mr-2 inline-block h-3 w-3 animate-pulse rounded-full bg-red-500 align-middle" />}{clock(secs)}</p>
          <div className="mx-auto mt-2 h-2 w-full max-w-[14rem] overflow-hidden rounded-full bg-white"><div className="h-full rounded-full bg-[#e0b400] transition-[width] duration-150" style={{ width: `${Math.round(level * 100)}%` }} /></div>
          <p className="mt-1.5 text-xs text-[#a7741a]">{phase === "paused" ? "잠깐 멈췄어요" : left > 0 ? `${clock(left)} 더 녹음하면 끝낼 수 있어요` : `끝낼 수 있어요 · ${REC_MAX_SECS / 60}분이 되면 저절로 멈춰요`}</p>
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
            {phase === "rec" ? <button type="button" onClick={pause} className={small}>잠깐 멈춤</button> : <button type="button" onClick={resume} className={small}>이어서 녹음</button>}
            <button type="button" onClick={finish} disabled={left > 0} className="rounded-full bg-[#5a3b00] px-4 py-2 text-sm font-bold text-white disabled:opacity-40">녹음 끝내기</button>
            <button type="button" onClick={reset} className="px-2 py-2 text-xs text-slate-400 underline">취소</button>
          </div>
        </div>
      )}
      {(phase === "done" || phase === "sending") && (
        <div className="rounded-2xl bg-[#fff8dc] px-3 py-3 ring-1 ring-[#ffe58a]">
          <p className="font-jua text-[15px] text-[#5a3b00]">{n}번 녹음 {recLabel(secs)} · 들어 보고 제출해요</p>
          {url && <audio controls preload="metadata" src={url} className="mx-auto mt-2 w-full max-w-[20rem]" />}
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
            <button type="button" onClick={send} disabled={phase === "sending"} className="rounded-full bg-[#5a3b00] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50">{phase === "sending" ? "올리는 중…" : `${n}번 녹음 제출하기`}</button>
            <button type="button" onClick={reset} disabled={phase === "sending"} className={small}>처음부터 다시</button>
          </div>
          <p className="mt-1.5 text-xs text-[#a7741a]">[제출하기]를 눌러야 올라가요. 화면을 닫으면 녹음이 사라져요.</p>
        </div>
      )}
      {error && <p className="mt-1.5 text-xs font-bold text-red-600" aria-live="polite">{error}</p>}
    </div>
  );
}
