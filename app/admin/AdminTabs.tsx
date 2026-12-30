import Icon from "@/components/Icon";
import Link from "next/link";
import { logout, markAppsSeen } from "@/app/actions";
import { adminAlerts } from "@/lib/adminAlerts";
import { expireUnpaid, purgeTimedOut } from "@/lib/cancellations";
import { safe } from "@/lib/safe";
import { countExamReview, purgeReceipts } from "@/lib/db";
import { ADMIN_GROUPS, groupOf, type AdminKey } from "@/lib/adminMenu";
import { autoCleanupHomeworkPhotos } from "@/lib/homeworkPhotos";
import { markOnsiteBooksReceived } from "@/lib/onsiteBooks";
import { syncWatchNotes } from "@/lib/watchServer";

// home = 관리 첫 화면: 할 일이 없어도 '모두 처리했어요' 한 줄, more = 첫 화면에서만 세는 할 일(신청서 없는 입금·격일반·수강 시간)
export default async function AdminTabs({ active, home = false, more = [] }: { active: AdminKey; home?: boolean; more?: { href: string; label: string; n: number }[] }) {
  // 관리 화면을 열 때마다: 30분 지난 입금 대기 자동 취소 + 자동 취소 7일 지난 것 삭제
  await safe("expireUnpaid", () => expireUnpaid(Date.now()), null);
  await safe("purgeTimedOut", () => purgeTimedOut(), undefined);
  // 수강증: 제출 안 한 기록은 하루 뒤, 확인이 끝난 사진·원문은 7일 뒤 자동으로 지워요 (무료 보관함 1GB 보호)
  await safe("purgeReceipts", () => purgeReceipts(), { dropped: 0, stripped: 0 });
  // 출석한 현장 학생은 교재 수령 완료로 자동 표시 (lib/onsiteBooks.ts)
  await safe("onsiteBooks", () => markOnsiteBooksReceived(), 0);
  // 따로 확인할 학생: 신청이 들어오면 적어 둔 내용을 학생 특이사항으로 (lib/watchServer.ts)
  await safe("watchNotes", () => syncWatchNotes(), undefined);
  // 숙제 사진: 다음 달 개강일부터 지난달 사진을 지워요 (하루 한 번, 기록·별은 그대로)
  await safe("hwPhotoCleanup", () => autoCleanupHomeworkPhotos(), 0);
  const { fresh, waiting, checks, delivery, desk, refunds, receipts } = await adminAlerts();
  const examReview = await safe("examReview", () => countExamReview(), 0); // 첫토익 모의고사 성적 중 학생 연결 확인 필요
  const tab = (on: boolean) =>
    `relative rounded-full px-4 py-2 font-bold ${on ? "bg-sky-deep text-white" : "bg-white text-sky-ink"}`;
  const dot = (n: number) => n > 0 && (
    <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[11px] text-white">{n}</span>
  );
  const appsTodo = fresh.length + waiting + checks + receipts;
  const chip = "rounded-full bg-sky-soft px-3.5 py-1.5 text-sm font-bold text-sky-ink hover:bg-[#d9eefb]";
  // 메뉴별 할 일 숫자 (빨간 숫자) · 지금 화면이 속한 묶음
  const todo: Partial<Record<AdminKey, number>> = { apps: appsTodo, delivery: delivery + desk, scores: examReview, special: refunds };
  const group = groupOf(active);
  return (
    <div className="space-y-3 print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-jua mr-2 text-3xl text-sky-ink">관리</h1>
          {/* 윗줄: 하는 일 묶음 4개 (묶음 안 할 일 숫자를 합쳐서 보여줘요) */}
          {ADMIN_GROUPS.map((g) => (
            <Link key={g.id} href={g.items[0].href} title={g.hint} className={tab(g.id === group.id)}>
              {g.title}{dot(g.items.reduce((n, i) => n + (todo[i.key] ?? 0), 0))}
            </Link>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <form action="/admin/students" className="flex items-center gap-1.5">
            <input name="q" placeholder="학생 이름·번호" autoComplete="off" className="input !w-40 !rounded-full !py-2 text-sm" />
            <button className="btn !rounded-full !py-2 !text-sm">찾기</button>
          </form>
          <form action={logout}>
            <button className="text-sm text-slate-500 underline">로그아웃</button>
          </form>
        </div>
      </div>

      <nav aria-label={`${group.title} 메뉴`} className="flex flex-wrap items-center gap-1.5">
        {group.items.map((i) => (
          <Link key={i.key} href={i.href} aria-current={active === i.key ? "page" : undefined} className={`relative inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-bold ${active === i.key ? "bg-sky-soft text-sky-ink ring-2 ring-sky-deep" : "text-slate-600 hover:bg-sky-soft"}`}>
            <Icon name={i.icon} size={18} />{i.label}{dot(todo[i.key] ?? 0)}
          </Link>
        ))}
      </nav>

      {/* 할 일 한 장 (2026-11-30 Vella: '할 일' 줄과 '지금 처리할 일' 줄을 하나로, 색은 숫자에만) */}
      {/* [매일 수업] 묶음 화면에서는 보여주지 않아요 (2026-12-17 Vella: 수업 화면에는 신청·교재 할 일이 필요 없어요 · 탭의 빨간 숫자는 그대로) */}
      {groupOf(active).id !== "daily" && (appsTodo + delivery + desk + more.length > 0 || home) && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-2 rounded-3xl bg-white px-5 py-4 shadow-sm">
          <b className="mr-2 font-jua text-xl text-sky-ink">지금 처리할 일</b>
          {appsTodo + delivery + desk + more.length === 0 && <span className="text-sm font-bold text-emerald-700">모두 처리했어요</span>}
          {waiting > 0 && <Link href="/admin#pay" className={chip}>입금 대기 <b className="text-red-500">{waiting}</b></Link>}
          {checks > 0 && <Link href="/admin#sms" className={chip}>입금 문자 확인 <b className="text-red-500">{checks}</b></Link>}
          {receipts > 0 && <Link href="/admin#receipts" className={chip}>수강증 확인 <b className="text-red-500">{receipts}</b></Link>}
          {more.map((x) => <a key={x.href} href={x.href} className={chip}>{x.label} <b className="text-red-500">{x.n}</b></a>)}
          {delivery > 0 && <Link href="/admin/delivery?pick=ship" className={chip}>택배 발송 대기 <b className="text-red-500">{delivery}</b></Link>}
          {desk > 0 && <Link href="/admin/delivery?pick=desk" className={chip}>데스크 수령 준비 <b className="text-red-500">{desk}</b></Link>}
          {fresh.length > 0 && (
            <form action={markAppsSeen} className="flex w-full flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-sm">
              <Link href="/admin#recent" className="font-bold text-sky-ink">새 신청 <b className="text-red-500">{fresh.length}</b></Link>
              <span className="min-w-0 flex-1 truncate text-slate-500">{fresh.slice(0, 3).map((x) => `${x.name}(${x.type})`).join(", ")}{fresh.length > 3 ? " 외" : ""}</span>
              <button className="rounded-full bg-sky-soft px-3 py-1 text-xs font-bold text-sky-deep">확인했어요</button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
