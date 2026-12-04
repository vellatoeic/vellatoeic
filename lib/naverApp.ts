// 네이버 글을 휴대폰의 네이버 앱으로 여는 주소 (components/NaverAppLink.tsx가 써요). 네이버 주소가 아니거나 컴퓨터면 null.
const NAVER = /^https?:\/\/([a-z0-9-]+\.)*naver\.com\//i;
// 네이버 로그인을 거쳐 그 글로 (2026-12-04 Vella: 컴퓨터에서도 바로 로그인 화면으로). 이미 로그인돼 있으면 네이버가 곧바로 글로 보내 줘요.
export function naverLoginUrl(url: string): string | null {
  return NAVER.test(url) ? `https://nid.naver.com/nidlogin.login?mode=form&url=${encodeURIComponent(url)}` : null;
}
export function naverAppUrl(url: string, ua: string): string | null {
  if (!/^https?:\/\/([a-z0-9-]+\.)*naver\.com\//i.test(url)) return null;
  const q = `inappbrowser?url=${encodeURIComponent(url)}&target=new&version=6`;
  if (/Android/i.test(ua)) return `intent://${q}#Intent;scheme=naversearchapp;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;package=com.nhn.android.search;S.browser_fallback_url=${encodeURIComponent(naverLoginUrl(url) ?? url)};end`;
  if (/iPhone|iPad|iPod/i.test(ua)) return `naversearchapp://${q}`;
  return null;
}

