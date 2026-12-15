"use client";

import { useEffect, useState } from "react";

// 단어 발음 듣기 (2026-12-15 Vella: 단어 테스트 답안에서 미국식 · 영국식 발음을 나눠 들려주기).
// 기기에 들어 있는 음성 읽기(브라우저 speechSynthesis)를 써서 비용·파일이 없어요. 음성은 기기마다 조금 달라요.
// 그 발음의 음성이 없는 기기에서는 버튼이 흐려지고, 음성 읽기를 아예 못 쓰는 브라우저에서는 버튼이 안 보여요.
const LANGS = [["en-US", "미국"], ["en-GB", "영국"]] as const;
type Lang = (typeof LANGS)[number][0];

const voiceFor = (lang: Lang) => {
  const all = window.speechSynthesis.getVoices();
  const norm = (v: SpeechSynthesisVoice) => v.lang.replace("_", "-").toLowerCase();
  return all.find((v) => norm(v) === lang.toLowerCase() && v.localService) ?? all.find((v) => norm(v) === lang.toLowerCase()) ?? null;
};

export default function SayWord({ word }: { word: string }) {
  const [ready, setReady] = useState(false);
  const [has, setHas] = useState<Record<Lang, boolean>>({ "en-US": true, "en-GB": true });
  const [on, setOn] = useState<Lang | null>(null);
  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    setReady(true);
    const check = () => { if (window.speechSynthesis.getVoices().length > 0) setHas({ "en-US": !!voiceFor("en-US"), "en-GB": !!voiceFor("en-GB") }); };
    check();
    window.speechSynthesis.addEventListener?.("voiceschanged", check);
    return () => window.speechSynthesis.removeEventListener?.("voiceschanged", check);
  }, []);
  if (!ready) return null;
  const say = (lang: Lang) => {
    const text = word.replace(/\([^)]*\)|\[[^\]]*\]/g, " ").replace(/[~…]/g, " ").replace(/\s+/g, " ").trim();
    if (!text) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    const v = voiceFor(lang);
    if (v) u.voice = v;
    u.rate = 0.9;
    u.onend = u.onerror = () => setOn((x) => (x === lang ? null : x));
    window.speechSynthesis.cancel();
    setOn(lang);
    window.speechSynthesis.speak(u);
  };
  return (
    <span className="ml-auto flex shrink-0 items-start gap-1">
      {LANGS.map(([lang, label]) => (
        <button key={lang} type="button" onClick={() => say(lang)} aria-label={`${word} ${label}식 발음 듣기`} title={has[lang] ? `${label}식 발음` : `이 기기에는 ${label}식 음성이 없어 비슷한 발음으로 들려요`}
          className={`rounded-full px-2 py-1 text-[11px] font-bold leading-none ${on === lang ? "bg-sky-deep text-white" : "bg-[#e6f4fc] text-[#1f5a80]"} ${has[lang] ? "" : "opacity-50"}`}>
          {label}
        </button>
      ))}
    </span>
  );
}
