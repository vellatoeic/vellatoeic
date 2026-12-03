// 네이버 글을 휴대폰의 네이버 앱으로 여는 주소 (components/NaverAppLink.tsx가 써요). 네이버 주소가 아니거나 컴퓨터면 null.
export function naverAppUrl(url: string, ua: string): string | null {
  if (!/^https?:\/\/([a-z0-9-]+\.)*naver\.com\//i.test(url)) return null;
  const q = `inappbrowser?url=${encodeURIComponent(url)}&target=new&version=6`;
  if (/Android/i.test(ua)) return `intent://${q}#Intent;scheme=naversearchapp;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;package=com.nhn.android.search;S.browser_fallback_url=${encodeURIComponent(url)};end`;
  if (/iPhone|iPad|iPod/i.test(ua)) return `naversearchapp://${q}`;
  return null;
}

