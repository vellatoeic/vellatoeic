import Icon from "@/components/Icon";
import Link from "next/link";
import { logout, markAppsSeen } from "@/app/actions";
import { adminAlerts } from "@/lib/adminAlerts";
import { expireUnpaid, purgeTimedOut } from "@/lib/cancellations";
import { safe } from "@/lib/safe";
import { countExamReview, purgeReceipts } from "@/lib/db";
import { ADMIN_GROUPS, groupOf, type AdminKey } from "@/lib/adminMenu";

export default async function AdminTabs({ active }: { active: AdminKey }) {
  // 관리 화면을 열 때마다: 30분 지난 입금 대기 자동 취소 + 자동 취소 7일 지난 것 삭제
  await safe("expireUnpaid", () => expireUnpaid(Date.now()), null);
  await safe("purgeTimedOut", () => purgeTimedOut(), undefined);
  // 수강증: 제출 안 한 기록은 하루 뒤, 확인이 끝난 사진·원문은 7일 뒤 자동으로 지워요 (무료 보관함 1GB 보호)
  await safe("purgeReceipts", () => purgeReceipts(), { dropped: 0, stripped: 0 });
  const { fresh, waiting, checks, delivery, desk, refunds, receipts } = await adminAlerts();
  const examReview = await safe("examReview", () => countExamReview(), 0); // 첫토익 모의고사 성적 중 학생 연결 확인 필요
  const tab = (on: boolean) =>
    `relative rounded-full px-4 py-2 font-bold ${on ? "bg-sky-deep text-white" : "bg-white text-sky-ink"}`;
  const dot = (n: number) => n > 0 && (
    <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[11px] text-white">{n}</span>
  );
  const appsTodo = fresh.length + waiting + checks + receipts;
  const chip = "rounded-full px-3 py-1.5 text-sm font-bold";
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

      <nav aria-label={`${group.title} 메뉴`} className="flex flex-wrap items-center gap-2 rounded-3xl bg-white/70 p-2 ring-1 ring-sky-main/40">
        <span className="px-2 text-xs font-bold text-slate-400">{group.hint}</span>
        {group.items.map((i) => (
          <Link key={i.key} href={i.href} aria-current={active === i.key ? "page" : undefined} className={`relative inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-bold ${active === i.key ? "bg-sky-soft text-sky-ink ring-2 ring-sky-deep" : "text-slate-600 hover:bg-sky-soft"}`}>
            <Icon name={i.icon} size={18} />{i.label}{dot(todo[i.key] ?? 0)}
          </Link>
        ))}
      </nav>

      {appsTodo + delivery + desk > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-3xl border-2 border-red-200 bg-white p-3 shadow-sm">
          <span className="inline-flex items-center gap-1 font-jua px-1 text-lg text-red-500"><Icon name="bell" size={22} />할 일</span>
          {fresh.length > 0 && (
            <form action={markAppsSeen} className="flex flex-wrap items-center gap-1.5 rounded-full bg-sky-soft py-1 pl-3 pr-1">
              <Link href="/admin#recent" className="text-sm font-bold text-sky-ink">
                <Icon name="new" size={16} className="mr-1" />새 신청 {fresh.length}건
                <span className="ml-1 font-normal text-slate-500">{fresh.slice(0, 3).map((x) => `${x.name}(${x.type})`).join(", ")}{fresh.length > 3 ? " 외" : ""}</span>
              </Link>
              <button className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-sky-deep">확인했어요 ✓</button>
            </form>
          )}
          {waiting > 0 && <Link href="/admin" className={`${chip} bg-amber-50 text-amber-700`}><Icon name="coins" size={16} className="mr-1" />입금 대기 {waiting}명</Link>}
          {checks > 0 && <Link href="/admin" className={`${chip} bg-red-50 text-red-600`}><Icon name="alert" size={16} className="mr-1" />입금 문자 확인 {checks}건</Link>}
          {receipts > 0 && <Link href="/admin#receipts" className={`${chip} bg-amber-50 text-amber-700`}><Icon name="clipboard" size={16} className="mr-1" />수강증 확인 {receipts}명</Link>}
          {delivery > 0 && <Link href="/admin/delivery?pick=ship" className={`${chip} bg-sky-deep text-white`}><Icon name="parcel" size={16} className="mr-1" />택배 발송 대기 {delivery}건</Link>}
          {desk > 0 && <Link href="/admin/delivery?pick=desk" className={`${chip} bg-sky-soft text-sky-ink ring-1 ring-sky-main`}><Icon name="school" size={16} className="mr-1" />현장 수령 준비 {desk}명</Link>}
        </div>
      )}
    </div>
  );
}
