"use client";
import { useEffect, useState } from "react";
import { pushStatus, subscribePush, unsubscribePush } from "@/app/pushActions";

// 알림 켜고 끄기 (2026-12-22 Vella: 학생은 '내 정보'에서 · 쌤은 [알림 보내기]에서). 기기마다 따로 켜요.
type State = "loading" | "unsupported" | "inapp" | "ios-install" | "denied" | "off" | "on";
const toBytes = (b64: string) => {
  const s = atob((b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(s.length));
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
};

export default function PushToggle({ publicKey, admin = false }: { publicKey: string; admin?: boolean }) {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    let live = true;
    (async () => {
      const ua = navigator.userAgent;
      const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
      const ok = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      let next: State;
      if (/KAKAOTALK|Instagram|NAVER\(|FBAN|FBAV|Line\//i.test(ua)) next = "inapp";
      else if (ios && !standalone) next = "ios-install";
      else if (!ok) next = "unsupported";
      else if (Notification.permission === "denied") next = "denied";
      else {
        const reg = await navigator.serviceWorker.getRegistration().catch(() => undefined);
        const sub = await reg?.pushManager.getSubscription().catch(() => null);
        next = sub && (await pushStatus(sub.endpoint, admin).catch(() => false)) ? "on" : "off";
      }
      if (live) setState(next);
    })();
    return () => { live = false; };
  }, [admin]);

  async function turnOn() {
    setBusy(true); setMsg("");
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") { setState(perm === "denied" ? "denied" : "off"); setMsg("알림을 허용해야 받을 수 있어요."); return; }
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const opts = { userVisibleOnly: true, applicationServerKey: toBytes(publicKey) };
      let sub: PushSubscription;
      try { sub = await reg.pushManager.subscribe(opts); }
      catch { const old = await reg.pushManager.getSubscription(); await old?.unsubscribe(); sub = await reg.pushManager.subscribe(opts); }
      const res = await subscribePush(sub.toJSON() as never, admin);
      if (res.error) { setMsg(res.error); return; }
      setState("on"); setMsg("알림을 켰어요.");
    } catch {
      setMsg("알림을 켜지 못했어요. 잠시 뒤 다시 눌러 주세요.");
    } finally { setBusy(false); }
  }
  async function turnOff() {
    setBusy(true); setMsg("");
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) { await unsubscribePush(sub.endpoint, admin); await sub.unsubscribe().catch(() => false); }
      setState("off"); setMsg("알림을 껐어요.");
    } catch { setMsg("끄지 못했어요. 다시 눌러 주세요."); } finally { setBusy(false); }
  }

  if (state === "loading") return <p className="text-sm text-slate-400">알림 상태를 확인하고 있어요…</p>;
  if (state === "inapp") return <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">카톡·인스타 안에서는 알림을 켤 수 없어요. <b>Safari나 크롬</b>으로 사이트를 열어 주세요.</p>;
  if (state === "ios-install") return (
    <div className="space-y-1 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
      <p className="font-bold">아이폰은 홈 화면에 추가한 뒤에 켤 수 있어요.</p>
      <p>① Safari 아래쪽 공유 버튼(□↑) → &apos;홈 화면에 추가&apos;</p>
      <p>② 홈 화면의 벨라토익 아이콘으로 들어와 로그인</p>
      <p>③ 이 화면에서 [알림 켜기]</p>
    </div>
  );
  if (state === "unsupported") return <p className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-600">이 브라우저는 알림을 받을 수 없어요. 휴대폰의 크롬·삼성 인터넷(갤럭시)이나 홈 화면에 추가한 Safari(아이폰)에서 켜 주세요.</p>;
  if (state === "denied") return <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">이 기기에서 알림이 <b>차단</b>돼 있어요. 휴대폰 설정 → 알림(또는 브라우저의 사이트 설정)에서 벨라토익 알림을 허용한 뒤 다시 들어와 주세요.</p>;
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        <span className={`rounded-full px-3 py-1 text-sm font-bold ${state === "on" ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{state === "on" ? "켜짐" : "꺼짐"}</span>
        {state === "on"
          ? <button type="button" onClick={turnOff} disabled={busy} className="btn-ghost !px-4 !py-2 !text-sm">{busy ? "끄는 중…" : "알림 끄기"}</button>
          : <button type="button" onClick={turnOn} disabled={busy} className="btn !px-5 !py-2.5 !text-sm">{busy ? "켜는 중…" : "알림 켜기"}</button>}
      </div>
      {msg && <p className="text-sm font-bold text-sky-deep">{msg}</p>}
    </div>
  );
}
