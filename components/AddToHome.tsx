import Icon from "./Icon";

// 휴대폰 홈 화면에 사이트를 앱처럼 추가하는 방법 (접이식)
export default function AddToHome() {
  return (
    <details className="rounded-[20px] border border-sky-deep/10 bg-white px-4 py-3 text-sm text-slate-600 shadow-[0_6px_22px_rgba(18,64,92,0.07)]">
      <summary className="flex cursor-pointer list-none items-center gap-2 font-jua text-base text-sky-ink"><Icon name="phone" size={24} />홈 화면에 추가하기 <span className="font-body text-sm font-normal text-slate-500">(앱처럼 열리고 알림도 받아요)</span></summary>
      <div className="mt-2 space-y-1.5">
        <p><b className="text-sky-ink">아이폰</b> · Safari 아래쪽 공유 버튼(□↑) → &apos;홈 화면에 추가&apos;</p>
        <p><b className="text-sky-ink">갤럭시</b> · 인터넷/크롬 오른쪽 위 ⋮ → &apos;홈 화면에 추가&apos;</p>
        <p>추가한 아이콘으로 들어와 <a href="/me#push" className="font-bold text-sky-deep underline">내 정보 → 알림 켜기</a>를 누르면 라이브 시작과 Vella쌤 공지를 알림으로 받아요.</p>
      </div>
    </details>
  );
}
