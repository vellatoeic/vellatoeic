import { DESK, DESK_OPEN, EARLY_PATH, isDeskPickup, deskDay } from "@/lib/config";
import Icon from "@/components/Icon";
import Link from "next/link";
import AutoRefresh from "@/components/AutoRefresh";
import CrossInvite from "@/components/CrossInvite";
import MergeInvite from "@/components/MergeInvite";
import { notFound, redirect } from "next/navigation";
import { todayKST, BOOKS, CLASSROOM, COURSES, KINDS, TRACKS, cohortLabel, pickupLabel, slotLabel, won } from "@/lib/config";
import { getApplication, getSetting } from "@/lib/db";
import { classDaysLabel, classTimes } from "@/lib/live";
import { specialDay } from "@/lib/special";
import HowToWatch from "@/components/HowToWatch";
import PromoCard from "@/components/PromoCard";
import AddToHome from "@/components/AddToHome";
import BookReceived from "@/components/BookReceived";
import { activeStudentApps } from "@/lib/student";
import { isAdmin } from "@/lib/auth";
import { sampleApplication } from "@/lib/previewApp";
import { signupMonths } from "@/lib/signupMonthsServer";
import { cohortFirstDay } from "@/lib/viewWindowServer";
import { classDaysOf, holidaysOf } from "@/lib/classCalendar";
import { BRING_BOOKS_TEXT, BULK_DELIVERY_TEXT, lateDeliveryWarning, LATE_DELIVERY_TEXT } from "@/lib/altContinue";
import { kstDate } from "@/lib/studentDays";
import { depositDeadline, expireUnpaid, ruleFrom } from "@/lib/cancellations";
import DepositCountdown from "@/components/DepositCountdown";
import CancelledNotice from "@/components/CancelledNotice";
import { safe } from "@/lib/safe";
import { loginSetup } from "@/lib/socialServer";

export const dynamic = "force-dynamic";

export default async function MyPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { id } = await params;
  const q = await searchParams;
  const { again } = q;
  const preview = id === "preview"; // 관리자 미리보기: 예시 신청으로 제출 후 화면을 봐요 (저장 안 함)
  if (preview && !(await isAdmin())) notFound();
  await safe("expireUnpaid", () => expireUnpaid(Date.now()), null); // 30분 지난 입금 대기는 먼저 자동 취소
  const a = preview ? await (async () => {
    const months = (await signupMonths()).map((m) => m.cohort);
    const cohort = months.find((c) => c === q.cohort) ?? months.at(-1) ?? todayKST().slice(0, 7);
    return sampleApplication(q, cohort, await safe("cohortFirstDay", () => cohortFirstDay(cohort), null));
  })() : await getApplication(id);
  if (!a) notFound();
  if (a.status === "cancelled") {
    return <CancelledNotice reason={a.cancel_reason} retryHref={a.kind === "onsite" && a.pickup_date ? EARLY_PATH : `/guide/${a.kind}`} kakao={await getSetting("kakao_channel_url")} />;
  }
  if (a.status === "refunded") {
    return (
      <div className="pt-12">
        <div className="card mx-auto max-w-sm space-y-2 text-center">
          <p className="font-jua text-2xl text-sky-ink">환불 처리된 신청이에요</p>
          <p className="text-slate-600">수강 정보가 없어요. Vella쌤에게 문의해 주세요.</p>
        </div>
      </div>
    );
  }
  const account = await getSetting("bank_account");
  const deadline = depositDeadline(a, await ruleFrom()); // 규칙 켜기 전 신청은 null (마감 안내 없음)
  // 개강 직전(학생 반 첫 수업일 3일 전 ~ 마지막 수업일)에 택배로 신청했으면 안내
  const lateDelivery = a.pickup === "delivery" && a.status !== "shipped" && await (async () => {
    const [days, holidays] = await Promise.all([classDaysOf(a), holidaysOf(a.cohort)]);
    const real = days.filter((d) => !holidays[d]).sort();
    return lateDeliveryWarning(kstDate(a.created_at), real[0] ?? null, real.at(-1) ?? null);
  })();
  // 본인으로 로그인돼 있을 때만 '교재 받았어요' 버튼을 보여줘요.
  const isMine = (await activeStudentApps()).apps.some((x) => x.id === a.id);
  // 출석 QR에서 넘어온 학생: 입금이 확인되면 바로 출석 화면으로 (2026-12-30)
  const fromQr = q.qr === "1" && isMine;
  if (fromQr && (a.status === "paid" || a.status === "shipped")) redirect("/check");
  const desk = isDeskPickup(a);
  const deskWaiting = desk && a.status === "paid";

  const online = a.kind === "online";
  const steps = !online && !desk
    ? ["신청서 제출", "납부 확인", "수업 준비 완료"]
    : ["신청서 제출", "납부 확인", a.pickup === "delivery" ? "교재 발송" : "교재 수령"];
  const done = a.status === "pending" ? 1 : a.status === "paid" && (online || desk) ? 2 : 3;

  return (
    <div className="stagger wide space-y-6 pt-8">
      {isMine && <CrossInvite apps={[a]} />}
      {isMine && <MergeInvite apps={[a]} />}
      {isMine && a.status === "pending" && <AutoRefresh />}
      {fromQr && <p className="note-strong text-center"><b>입금 전이라 아직 출석이 안 됐어요.</b><br />입금이 확인되면 이 화면이 자동으로 출석 화면으로 바뀌어요.</p>}
      {preview && (
        <div className="space-y-2 rounded-2xl bg-amber-50 p-3 text-center text-sm font-bold text-amber-800">
          <p>관리자 미리보기예요. 예시 학생이라 신청은 저장되지 않아요.</p>
          <div className="grid grid-cols-3 gap-2">
            {([["pending", "제출 직후"], ["paid", "입금 확인 뒤"], ["shipped", "교재 받은 뒤"]] as const).filter(([st]) => st !== "shipped" || a.pickup === "delivery" || isDeskPickup(a)).map(([st, label]) => (
              <Link key={st} scroll={false} href={`/my/preview?${new URLSearchParams({ kind: a.kind, cohort: a.cohort, course: a.course, track: a.track, slot: a.slot ?? "", pickup: a.pickup, desk: a.pickup_date ? "1" : "0", d: a.pickup_date ?? "", t: a.pickup_time ?? "", ...(a.discount ? { promo: "1" } : {}), st })}`} className={`rounded-xl py-2 ${a.status === st ? "bg-amber-300 text-amber-900" : "bg-white"}`}>{label}</Link>
            ))}
          </div>
        </div>
      )}
      <div className="text-center">
        <p className="mb-2 inline-block rounded-full bg-sky-deep px-5 py-1.5 font-jua text-2xl text-white">{Number(a.cohort.slice(5, 7))}월 수업</p>
        <h1 className="font-jua text-4xl text-sky-ink">
          {a.status === "pending" ? "아직 납부 전이에요" : online && a.status === "paid" ? "납부 확인 완료!" : "모든 준비 완료!"}
        </h1>
        <p className="mt-2 text-slate-600">{a.name}님, 이 페이지를 즐겨찾기 해두면 진행 상황을 확인할 수 있어요.</p>
      </div>

      {/* 컴퓨터(1024px 이상): 왼쪽 진행 단계·입금 안내 / 오른쪽 수업 듣는 방법·신청 내용 (휴대폰은 위아래 같은 순서) */}
      <div className="space-y-6 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6 lg:space-y-0">
      <div className="space-y-6">
      {a.continuing && a.course === "start" && (
        <p className="rounded-3xl border-2 border-yellow-300 bg-yellow-100 p-5 text-center font-jua text-xl leading-relaxed text-yellow-900"><Icon name="book" size={26} className="mr-1" />{BRING_BOOKS_TEXT}</p>
      )}

      {again && (
        <p className="card !bg-sky-soft text-center font-bold text-sky-ink">이미 제출한 신청이 있어요.<br />다시 제출하지 않아도 돼요.</p>
      )}

      {a.status === "pending" && (
        <div className="card !py-5 text-center">
          <p className="font-jua text-xl text-sky-ink">아래 계좌로 <span className="text-sky-deep">입금해야 신청이 완료</span>돼요</p>
          <p className="mt-1 text-sm text-slate-500">지금은 신청서만 제출된 상태예요.</p>
        </div>
      )}

      <ol className="card flex items-center justify-between gap-2">
        {steps.map((s, i) => (
          <li key={s} className="flex flex-1 flex-col items-center gap-2 text-center">
            <span
              className={`flex h-10 w-10 items-center justify-center rounded-full font-bold ${
                i < done ? "bg-sky-deep text-white" : "bg-sky-soft text-sky-ink/40"
              }`}
            >
              {i < done ? "✓" : i + 1}
            </span>
            <span className={`text-sm font-bold ${i < done ? "text-sky-ink" : "text-slate-400"}`}>{s}</span>
          </li>
        ))}
      </ol>

      {a.status === "pending" && (
        <section className="card space-y-3 text-center">
          <p className="text-sm text-slate-500">아래 계좌로 입금해 주세요</p>
          <p className="font-jua text-4xl text-sky-ink">{won(a.amount)}</p>
          <p className="rounded-2xl bg-sky-soft p-4 text-lg font-bold text-sky-ink">
            {account || "계좌 안내 준비 중이에요"}
          </p>
          <p className="text-sm text-slate-600">
            입금자명: <b>{a.depositor}</b>
          </p>
          {deadline && <DepositCountdown deadline={deadline} />}
          <PromoCard amount={a.amount} discount={a.discount ?? 0} />
          <p className="text-xs text-slate-400">입금이 확인되면 이 화면이 &apos;납부 확인&apos;으로 바뀌어요. 보통 몇 분 안에 자동 확인돼요.</p>
          {a.pickup === "delivery" && <p className="text-xs text-slate-500">입금이 확인되면 바로 택배를 접수해요 <Icon name="parcel" size={16} /></p>}
          {lateDelivery && <p className="note-warm"><Icon name="parcel" size={18} className="mr-1" />{LATE_DELIVERY_TEXT}</p>}
        </section>
      )}

      {a.status !== "pending" && (
        <section className="card text-center">
          <p className="text-lg text-slate-700">
            {a.pickup === "delivery"
              ? a.status === "shipped"
                ? <>교재를 택배로 보냈어요.<br />곧 도착해요!</>
                : <><b className="font-jua text-xl text-sky-ink">불라방 택배 접수 완료!</b><br />다다다닥 달려갑니다 <Icon name="parcel" size={20} /><br /><span className="text-base text-slate-500">{!lateDelivery && <><b className="text-sky-ink">{BULK_DELIVERY_TEXT}</b><br /></>}발송 이후 수령일까지 평일 기준 2~3일 소요됩니다.</span></>
              : !desk
                ? <>납부가 확인됐어요.<br />첫 수업 날 {CLASSROOM}에서 <b>출석 QR</b>을 찍고<br />교재를 받아요. 수강 시간에 맞춰 와 주세요!</>
                : a.status === "shipped"
                  ? "교재 수령이 확인됐어요. 수업 준비 완료!"
                  : <>납부가 확인됐어요.<br />{a.pickup_date ? <><b>{specialDay(deskDay(a.cohort, a.pickup_date)!)}{deskDay(a.cohort, a.pickup_date) === a.pickup_date ? ` ${a.pickup_time}` : "부터"}</b>{deskDay(a.cohort, a.pickup_date) === a.pickup_date ? "에 " : " "}</> : ""}{DESK}에서 교재를 받아 가세요!{a.pickup_date && deskDay(a.cohort, a.pickup_date) !== a.pickup_date && <><br /><span className="text-sm">{Number(a.cohort.slice(5))}월 교재는 {specialDay(DESK_OPEN[a.cohort])}부터 받을 수 있어요.</span></>}</>}
          </p>
          {lateDelivery && <p className="mt-3 note-warm"><Icon name="parcel" size={18} className="mr-1" />{LATE_DELIVERY_TEXT}</p>}
        </section>
      )}

      {a.status !== "pending" && (
        <div className="space-y-2 text-center">
          <Link href="/class" className="btn w-full">강의 수강하러 가기 →</Link>
          <p className="text-sm text-sky-deep">강의실에서 라이브와 강의 영상을 볼 수 있어요!</p>
        </div>
      )}

      {deskWaiting && (isMine || preview) && <BookReceived id={a.id} when={a.pickup_date ? `${specialDay(a.pickup_date)} ${a.pickup_time ?? ""}` : undefined} />}

      </div>
      <div className="space-y-6">
      {a.kind === "online" && <HowToWatch days={classDaysLabel(a)} times={classTimes(a)} login={(await loginSetup()).mode} />}

      <section className="card">
        <h2 className="font-jua text-xl text-sky-ink">신청 내용</h2>
        <dl className="mt-3 grid grid-cols-[6rem_1fr] gap-y-2 text-[15px]">
          <dt className="text-slate-500">기수</dt><dd>{cohortLabel(a.cohort)}</dd>
          <dt className="text-slate-500">수강 형태</dt><dd>{KINDS[a.kind].label}</dd>
          <dt className="text-slate-500">반</dt><dd>{COURSES[a.course].label} {TRACKS[a.track]}</dd>
          {a.slot && (<><dt className="text-slate-500">수강 시간</dt><dd>{slotLabel(a, a.slot)}</dd></>)}
          <dt className="text-slate-500">교재</dt><dd>{a.books.map((b) => BOOKS[b]).join(", ")}</dd>
          <dt className="text-slate-500">수령 방법</dt><dd>{pickupLabel(a.kind, a.pickup, a.pickup_date)}</dd>
          {a.address && (<><dt className="text-slate-500">주소</dt><dd>{a.address}</dd></>)}
          {a.pickup_date && (<><dt className="text-slate-500">수령 희망</dt><dd>{specialDay(a.pickup_date)} {a.pickup_time} · {DESK}</dd></>)}
          <dt className="text-slate-500">교재비</dt><dd className="font-bold">{won(a.amount)}{(a.discount ?? 0) > 0 && <span className="ml-1 text-sm font-normal text-sky-deep">(후기 이벤트 {won(a.discount!)} 할인)</span>}</dd>
        </dl>
      </section>

      <AddToHome />
      </div>
      </div>
    </div>
  );
}
