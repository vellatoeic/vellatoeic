import ReviewHowTo from "./ReviewHowTo";
import { REVIEW_URL_KEY, reviewLink } from "@/lib/specialReview";
import Icon from "@/components/Icon";
import IconText from "@/components/IconText";
import { activeStudentApps } from "@/lib/student";
import { expireSpecialDeposits, getProspectByAccount, getSetting, getSpecialRegistrationsFor, listSpecialLectures, listSpecialMaterials, listSpecialRegistrations, specialRegistrationsOfProspect, reviewPassesFor } from "@/lib/db";
import { CLASSROOM, DEPOSIT_MINUTES, SPECIAL_DEPOSIT, won } from "@/lib/config";
import { specialLogout } from "@/app/actions";
import { SPECIAL_CAPACITY, isMockSpecial, opensLabel, canSeeSpecialMaterials, replayOpen, specialDay, deadlineBadge, needsDeposit, onsiteTaken, specialConfirmed, specialRegistrationOpen, lateFor, specialEnded, specialStarted, specialWhen } from "@/lib/special";
import { getAccountId, getPendingLink } from "@/lib/auth";
import { readyProviders } from "@/lib/socialLogin";
import { safe } from "@/lib/safe";
import Link from "next/link";
import GuestForm from "./GuestForm";
import { todayKST } from "@/lib/config";
import SpecialForm from "./SpecialForm";
import { publicSpecials } from "@/lib/specialPlan";
import SpecialLogin from "./SpecialLogin";
import SocialButtons from "@/components/SocialButtons";
import { loginSetup } from "@/lib/socialServer";

export const dynamic = "force-dynamic";
export const metadata = { title: "특강 신청 · vella_toeic", robots: { index: false } };

export default async function SpecialPage({ searchParams }: { searchParams: Promise<{ expired?: string; guest?: string; student?: string }> }) {
  const { expired, guest, student } = await searchParams;
  await expireSpecialDeposits(DEPOSIT_MINUTES);
  const { apps: myApps } = await activeStudentApps();
  // 비수강생(2026-11-28 Vella): 학원 문자 → 카카오·구글 로그인 + 이름·휴대폰 → 현장 신청 (계정 = 학생 번호, prospects)
  const [accountId, pendingLink] = await Promise.all([safe("special.account", () => getAccountId(), null), safe("special.pending", () => getPendingLink(), null)]);
  const prospect = accountId ? await safe("special.prospect", () => getProspectByAccount(accountId), null) : null;
  const pendingNew = pendingLink && !pendingLink.none ? pendingLink : null; // 처음 로그인한 카카오·구글 (아직 계정 없음)
  const [events, studentRegs, guestRegs] = await Promise.all([
    listSpecialLectures().then(publicSpecials),
    getSpecialRegistrationsFor(myApps.map((a) => a.id)),
    prospect ? specialRegistrationsOfProspect(prospect.id) : Promise.resolve([]),
  ]);
  const mine = [...new Map([...studentRegs, ...guestRegs].map((r) => [r.id, r])).values()];
  // 비수강생 화면: ?guest=1, 또는 수강 신청 없이 비수강생 기록·처음 로그인만 있을 때 (?student=1이면 수강생 신청 화면)
  const guestView = guest === "1" || (student !== "1" && myApps.length === 0 && (!!prospect || !!pendingNew));
  const guestLoggedIn = !!accountId || !!pendingNew;
  const account = await getSetting("bank_account");
  // 학생 로그인 방식: 구글·카카오만이면 이름·비밀번호 칸 없이 로그인한 학생으로 신청해요
  const login = await loginSetup();
  const socialOnly = login.mode === "social";
  const loggedIn = myApps.length > 0;
  // 아직 열리지 않은(오늘 이후) 특강은 모두 보여주고, 마감된 것은 '신청이 마감됐어요'로 막아요.
  const today = todayKST();
  const tomorrow = new Date(Date.parse(`${today}T00:00:00Z`) + 24 * 3600 * 1000).toISOString().slice(0, 10);
  // 로그인한 학생은 신청한 달(기수)의 특강만 (2026-11-27 Vella: 11월 말에 미리 들어온 12월 학생이 11월 특강을 보고 헷갈리지 않게.
  // 특강 신청은 특강 날짜 달 기수 수강생만 할 수 있어요). 로그인 안 한 방문자는 모두 보여요.
  const myMonths = new Set(myApps.map((a) => a.cohort));
  const lateSetting = await getSetting("special_late"); // 한 학생만 늦게 신청 (lib/special.ts lateFor)
  const upcoming = events.map((event) => lateFor(event, lateSetting, myApps.map((x) => x.id))).filter((event) => event.event_date >= today && (!loggedIn || myMonths.has(event.event_date.slice(0, 7))));
  const open = upcoming.filter((event) => specialRegistrationOpen(event));
  // 현장 정원(90명): 다가오는 특강마다 현장 신청 수 (취소 제외)
  const allUpcoming = events.filter((event) => event.event_date >= today);
  const taken = new Map(await Promise.all(allUpcoming.map(async (e) => [e.id, onsiteTaken(await listSpecialRegistrations(e.id))] as const)));
  const fullOf = (id: string) => (taken.get(id) ?? 0) >= SPECIAL_CAPACITY;
  const appliedIds = new Set(mine.filter((r) => r.deposit !== "cancelled").map((r) => r.special_lecture_id));
  // 네이버 후기가 확인된 특강 (후기가 필요한 특강은 확인된 수강생만 신청)
  const passedIds = new Set((loggedIn ? await reviewPassesFor(myApps.map((a) => a.id)) : []).map((p) => p.special_lecture_id));
  const guestRound = (event: (typeof events)[number]) => {
    const month = event.event_date.slice(0, 7);
    const list = events.filter((e) => e.event_date.startsWith(month)).sort((x, y) => x.event_date.localeCompare(y.event_date) || x.starts_at.localeCompare(y.starts_at));
    return `${list.findIndex((e) => e.id === event.id) + 1}회차`;
  };
  // 비수강생 목록: 남은 자리 수는 학생에게 보여주지 않아요(관리 화면에서만). deposit = 보증금이 있는 특강, mock = 개인번호 안내
  const guestEvents = allUpcoming.map((event) => ({ id: event.id, title: `${guestRound(event)} · ${event.title}`, when: specialWhen(event), closed: !specialRegistrationOpen(event), full: fullOf(event.id), badge: deadlineBadge(event), mine: appliedIds.has(event.id), opens: opensLabel(event), deposit: needsDeposit(event), mock: isMockSpecial(event) }));
  const guestProviders = readyProviders();
  // 이름 칸 미리 채우기: 비수강생 기록 → 수강 신청 이름 → 카카오 별명(한글 2~5자일 때만)
  const nick = pendingNew?.nick?.replace(/\s/g, "") ?? "";
  const guestName = prospect?.name ?? myApps[0]?.name ?? (/^[가-힣]{2,5}$/.test(nick) ? nick : "");
  // 맨 위 글자: 다가오는 첫 특강 요일 (금 → 금요 특강, 토 → 토요 특강, 그 외·없음 → 특강)
  const firstDay = upcoming.length ? new Date(`${[...upcoming].sort((x, y) => x.event_date.localeCompare(y.event_date))[0].event_date}T00:00:00Z`).getUTCDay() : -1;
  const weekdayLabel = firstDay === 5 ? "금요 특강" : firstDay === 6 ? "토요 특강" : "특강";
  // 몇 회차 특강인지 (그 달 특강을 날짜순으로 1회차·2회차…) — 학생이 한눈에 구분하게 (2026-12-01 Vella)
  const roundOf = (event: (typeof events)[number]) => {
    const month = event.event_date.slice(0, 7);
    const list = events.filter((e) => e.event_date.startsWith(month)).sort((x, y) => x.event_date.localeCompare(y.event_date) || x.starts_at.localeCompare(y.starts_at));
    return `${Number(month.slice(5, 7))}월 ${list.findIndex((e) => e.id === event.id) + 1}회차`;
  };
  const toApply = upcoming.filter((event) => !appliedIds.has(event.id)); // 이미 신청한 특강은 위 '신청 확인' 줄로
  const applyNow = toApply.filter((event) => open.includes(event)); // 지금 신청할 수 있는 특강만 신청서에
  const notYet = toApply.filter((event) => !open.includes(event)); // 아직 신청 전·마감: 안내 한 줄
  const eventById = new Map(events.map((event) => [event.id, event]));
  // 특강은 실시간으로만(2026-12-04 Vella): 신청 줄은 특강 당일까지만 보이고 다음 날부터 빠져요. 다시 보기 없음.
  const myRows = await Promise.all(
    mine
      .filter((registration) => eventById.has(registration.special_lecture_id) && (today <= eventById.get(registration.special_lecture_id)!.event_date || replayOpen(eventById.get(registration.special_lecture_id)!, today)))
      .map(async (registration) => {
        const event = eventById.get(registration.special_lecture_id)!;
        const canSee = canSeeSpecialMaterials(registration, event.event_date, today, event.replay_until);
        const replay = replayOpen(event, today) || (!!event.replay_until && specialEnded(event));
        // started: 특강 시작 뒤 / past: 특강이 끝난 뒤(입장 링크 닫힘)
        return { registration, event, canSee, replay, started: specialStarted(event), past: specialEnded(event), materials: canSee ? await listSpecialMaterials(registration.special_lecture_id) : [] };
      }),
  );
  // 다가오는 특강이 먼저(가까운 순), 지난 특강은 그 아래(최근 순)
  myRows.sort((a, b) => {
    const pa = a.event.event_date < today, pb = b.event.event_date < today;
    if (pa !== pb) return pa ? 1 : -1;
    return pa ? b.event.event_date.localeCompare(a.event.event_date) : a.event.event_date.localeCompare(b.event.event_date);
  });

  return (
    <div className="stagger space-y-6 pt-8">
      {expired && <p className="card !bg-slate-100 flex items-center justify-center gap-2 font-bold text-slate-600"><Icon name="book" size={24} />끝난 특강이에요 · 특강은 실시간으로만 볼 수 있어요</p>}
      <div className="text-center">
        <span className="rounded-full bg-sky-main px-4 py-1.5 text-sm font-bold text-sky-ink">{weekdayLabel}</span>
        <h1 className="font-jua mt-3 text-4xl text-sky-ink">{guestView ? "비수강생 특강 신청" : "특강 신청"}</h1>
        <p className="mt-2 text-slate-600">{guestView ? `벨라토익 수강생이 아니어도 현장(${CLASSROOM})에서 들을 수 있어요.` : "현장 또는 불라방으로 신청할 수 있어요."}</p>
      </div>

      <div className="mx-auto max-w-2xl space-y-4">
      {myRows.length > 0 && (
        <section className="space-y-3">
          {myRows.map(({ registration, event, materials, canSee, started, past, replay }) => (
            // 신청한 특강: 한 줄('신청 확인')로 접어 두고, 누르면 강의실·자료·링크 안내가 펼쳐져요. 입금이 필요한 신청은 펼친 채로.
            <details key={registration.id} className="card group !p-0" open={registration.deposit !== "cancelled" && !specialConfirmed(registration, event.event_date) && !past}>
              <summary className="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2 text-sm text-sky-deep"><span className="rounded-full bg-sky-deep px-2.5 py-0.5 font-jua text-xs text-white">{roundOf(event)}</span>{specialWhen(event)}</span>
                  <b className="block font-jua text-lg text-sky-ink"><IconText text={event.title} /> · {registration.mode === "onsite" ? "현장" : "불라방"}</b>
                </span>
                {(() => {
                  const st = past && replay ? { tone: "bg-sky-soft text-sky-ink", text: "다시 보기" } : past ? { tone: "bg-slate-100 text-slate-600", text: "끝난 특강" }
                    : registration.deposit === "cancelled" ? { tone: "bg-slate-200 text-slate-600", text: "취소됨" }
                    : specialConfirmed(registration, event.event_date) ? { tone: "bg-emerald-100 text-emerald-700", text: "신청 확정" }
                    : { tone: "bg-amber-200 text-amber-900", text: "입금 필요" };
                  return <span className={`shrink-0 rounded-full px-3 py-1 text-sm font-bold ${st.tone}`}>{st.text}</span>;
                })()}
                <span className="shrink-0 text-sm font-bold text-sky-deep"><span className="group-open:hidden">신청 확인</span><span className="hidden group-open:inline">접기</span></span>
              </summary>
              <div className="space-y-3 border-t border-sky-soft p-4">
              <p className="text-sm text-slate-500">{registration.name}{registration.mode === "onsite" && !past ? ` · ${CLASSROOM}` : ""}</p>
              {registration.mode === "onsite" && !started ? (
                <div className="space-y-3">
                  {!needsDeposit(event) ? null : registration.deposit === "paid" ? (
                    <p className="rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-800">
                      특강에 참여하면 현장에서 보증금 {won(SPECIAL_DEPOSIT)}을 100% 돌려드려요. 그날 만나요!
                    </p>
                  ) : registration.deposit === "review" ? (
                    <p className="rounded-2xl bg-sky-soft p-4 text-sm text-slate-700"><b>입금 대기 · 확인 중이에요.</b><br />Vella쌤이 확인하면 신청이 확정돼요.</p>
                  ) : registration.deposit === "cancelled" ? (
                    <p className="rounded-2xl bg-slate-100 p-4 text-sm text-slate-600"><b>신청이 취소됐어요.</b><br />신청 후 {DEPOSIT_MINUTES}분 안에 보증금 입금이 확인되지 않았어요. 위에서 다시 신청할 수 있어요.</p>
                  ) : (
                    <div className="rounded-2xl border-2 border-amber-200 bg-amber-50 p-4 text-sm text-slate-700">
                      <p className="flex items-center gap-1.5 font-jua text-lg text-amber-700"><Icon name="people" size={26} />보증금 {won(SPECIAL_DEPOSIT)} 안내</p>
                      <p className="mt-1">보증금 1만 원을 <b>본인 이름으로</b> 입금해 주세요.<br />특강에 참여하면 <b>현장에서 100% 돌려드려요.</b><br />보증금은 &apos;이 특강, 꼭 함께하자&apos;는 우리 사이의 작은 약속이에요.</p>
                      <p className="mt-3 rounded-xl bg-white p-3 text-center font-bold text-sky-ink">{account || "계좌 안내 준비 중이에요"}</p>
                      <p className="mt-2 text-center">입금자명: <b>{registration.name}</b> · {won(SPECIAL_DEPOSIT)}</p>
                      <p className="mt-1 text-center text-xs text-slate-500">
                        {new Date(Date.parse(registration.created_at) + DEPOSIT_MINUTES * 60 * 1000).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}까지 입금해 주세요.
                        <br />신청 후 {DEPOSIT_MINUTES}분 안에 입금이 확인되지 않으면 신청이 자동 취소돼요.
                      </p>
                    </div>
                  )}
                  <p className="rounded-2xl bg-sky-soft p-4 text-sm text-slate-700">{specialWhen(event)} · 시작 10분 전까지 필기구를 챙겨 {CLASSROOM}로 와주세요.</p>
                </div>
              ) : !canSee ? (
                <p className="rounded-2xl bg-slate-100 p-4 text-sm text-slate-600">{needsDeposit(event) ? "보증금이 확인된 신청만" : "확정된 신청만"} 특강 자료와 링크를 볼 수 있어요.</p>
              ) : (
                <div className="space-y-3">
                  {event.replay_until
                    ? <p className="rounded-2xl bg-sky-soft p-3 text-center text-sm font-bold text-sky-ink">이 특강은 {specialDay(event.replay_until)}까지 자료와 녹화본을 다시 볼 수 있어요</p>
                    : <p className="rounded-2xl bg-amber-50 p-3 text-center text-sm font-bold text-amber-700">{past ? "특강이 끝났어요 · 특강은 실시간으로만 볼 수 있어요" : "특강은 실시간으로만 볼 수 있어요 · 다시 보기가 없어요"}</p>}
                  {event.material_note && (
                    <div className="rounded-2xl border-2 border-sky-main bg-white p-4 text-center text-[15px] leading-relaxed text-slate-700">
                      {event.material_note.split("\n").map((line, i) =>
                        /^\(.*\)$/.test(line.trim())
                          ? <p key={i} className="mt-1 text-xs font-bold text-red-500"><IconText text={line} /></p>
                          : line.trim() ? <p key={i}><IconText text={line} /></p> : <p key={i} className="h-3" aria-hidden />,
                      )}
                    </div>
                  )}
                  {materials.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {materials.map((material) => (
                        <a key={material.id} href={`/special/material/${material.id}`} target="_blank" rel="noreferrer" className="btn-ghost gap-1.5 !py-2 text-sm"><Icon name="doc" size={20} />{material.file_name}</a>
                      ))}
                    </div>
                  ) : (
                    <p className="rounded-2xl bg-sky-soft p-4 text-sm text-slate-700">{past ? "올라온 자료가 없어요." : "자료는 특강 하루 전에 이 페이지에 올라와요."}</p>
                  )}
                  {past && replay ? (event.youtube_id ? (
                    <a href={`https://youtu.be/${event.youtube_id}`} target="_blank" rel="noreferrer" className="btn flex w-full items-center justify-center gap-2 text-center"><Icon name="play" size={24} />특강 다시 보기 ↗</a>
                  ) : (
                    <p className="rounded-2xl bg-sky-soft p-4 text-center text-sm font-bold text-sky-ink">녹화본 링크가 곧 이곳에 올라와요</p>
                  )) : past ? null : event.youtube_id ? (
                    <a href={`https://youtu.be/${event.youtube_id}`} target="_blank" rel="noreferrer" className="btn flex w-full items-center justify-center gap-2 text-center"><Icon name="mic" size={28} />특강 입장하기 ↗</a>
                  ) : (
                    <p className="rounded-2xl bg-sky-soft p-4 text-center text-sm font-bold text-sky-ink">
                      <Icon name="laptop" size={22} className="mr-1" />특강 링크는 {event.event_date === today ? "특강 시작 전에" : event.event_date === tomorrow ? "내일" : "특강 당일"} 이곳에 올라와요
                    </p>
                  )}
                </div>
              )}
              </div>
            </details>
          ))}
        </section>
      )}
      {guestView ? (
        <>
          {allUpcoming.length === 0 ? <p className="card text-center text-slate-500">지금 신청할 수 있는 특강이 없어요.</p>
            : !guestLoggedIn ? (
              <div className="card space-y-3 text-center">
                <p className="font-jua text-xl text-sky-ink">카카오·구글로 로그인하고 신청해요</p>
                <p className="text-sm text-slate-600">로그인하면 신청 내용과, 특강에서 본 모의고사 성적을 여기서 확인할 수 있어요.</p>
                {/* 이름+비밀번호로 로그인한 예전 수강생이면 지금 신청에 그 계정을 연결해요(개인번호가 이어져요) */}
                {guestProviders.length > 0 ? <SocialButtons providers={guestProviders} next="/special?guest=1" link={myApps.length > 0} /> : <p className="text-sm text-slate-500">로그인을 준비 중이에요. 잠시 후 다시 들어와 주세요.</p>}
              </div>
            )
            : <GuestForm events={guestEvents} name={guestName} phone={prospect?.phone ?? ""} optIn={prospect?.news_opt_in ?? false} />}
          {pendingNew && (
            <p className="text-center text-sm text-slate-500">전에 벨라토익 교재 신청을 한 적이 있나요? <Link href="/login?next=/special" className="font-bold text-sky-deep underline">내 신청과 연결하기</Link></p>
          )}
          <p className="text-center text-sm text-slate-500">벨라토익 수강생이에요 → <Link href="/special?student=1" className="font-bold text-sky-deep underline">수강생 특강 신청</Link></p>
        </>
      ) : upcoming.length === 0
        ? <p className="card text-center text-slate-500">{loggedIn ? `${[...myMonths].sort().map((m) => `${Number(m.slice(5, 7))}월`).join("·")} 특강이 열리면 여기에 보여요.` : "로그인 후 이용해 주세요. 로그인하면 내 수업 달의 특강이 보여요."}</p>
        : socialOnly && !loggedIn
          ? (
            <div className="card space-y-3 text-center">
              <p className="font-jua text-xl text-sky-ink">로그인하고 특강을 신청해요</p>
              <p className="text-sm text-slate-600">강의실과 같은 구글·카카오 계정으로 로그인해 주세요.</p>
              <SocialButtons providers={login.providers} next="/special" />
            </div>
          )
          : applyNow.length === 0 ? null : <SpecialForm needPin={!socialOnly} reviewUrl={reviewLink(await getSetting(REVIEW_URL_KEY))} events={applyNow.map((event) => ({ id: event.id, round: roundOf(event), title: event.title, when: specialWhen(event), closed: !open.includes(event), badge: deadlineBadge(event), full: fullOf(event.id), deposit: needsDeposit(event), opens: opensLabel(event), review: !!event.review_required && !passedIds.has(event.id) }))} />}
      {/* 네이버 후기 쓰는 방법: 신청서의 후기 올리기 칸이 안 보이는 사람(로그인 전 · 이미 후기 확인·신청한 학생 · 아직 신청 전)에게도 보여요 (2026-12-16 Vella: 안내가 안 보여요) */}
      {!guestView && upcoming.some((e) => e.review_required) && !(loggedIn && applyNow.some((e) => e.review_required && !passedIds.has(e.id))) && (
        <div className="card space-y-2 !p-4">
          <p className="font-jua text-lg text-sky-ink">후기 남기고 무료 특강 듣자!</p>
          <ReviewHowTo url={reviewLink(await getSetting(REVIEW_URL_KEY))} open={!loggedIn} />
        </div>
      )}
      {!guestView && (loggedIn || !socialOnly) && notYet.map((event) => (
        <div key={event.id} className="card flex items-center gap-3 !p-4">
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-x-2 text-sm text-slate-500"><span className="rounded-full bg-slate-400 px-2.5 py-0.5 font-jua text-xs text-white">{roundOf(event)}</span>{specialWhen(event)}</span>
            <b className="block font-jua text-lg text-slate-600"><IconText text={event.title} /></b>
          </span>
          <span className="shrink-0 rounded-full bg-slate-100 px-3 py-1 text-sm font-bold text-slate-600">{opensLabel(event) ?? "신청 마감"}</span>
        </div>
      ))}
      {!guestView && !loggedIn && allUpcoming.length > 0 && (
        <Link href="/special?guest=1" className="card flex items-center justify-between gap-3 !py-4">
          <span>
            <b className="block font-jua text-lg text-sky-ink">벨라토익 수강생이 아니에요</b>
            <span className="text-sm text-slate-600">학원 문자를 받고 오셨나요? 현장 특강은 누구나 신청할 수 있어요.</span>
          </span>
          <span className="shrink-0 font-bold text-sky-deep">신청하기 →</span>
        </Link>
      )}

      {prospect?.student_no && (
        <div className="card space-y-2 text-center">
          <p className="text-sm text-slate-600">{prospect.name} · 내 개인번호</p>
          <p className="font-jua text-4xl tracking-[0.2em] text-sky-ink">{prospect.student_no}</p>
          <p className="text-sm text-slate-600">모의고사 답안지 <b>&apos;수험번호&apos;</b> 칸에 적어 주세요.</p>
          <Link href="/class/scores" className="btn-ghost inline-flex !py-2 text-sm"><Icon name="chart" size={20} className="mr-1" />내 모의고사 성적 보기</Link>
        </div>
      )}
      {myRows.length === 0 && !(guestView || (login.mode !== "pin" && loggedIn)) && <SpecialLogin providers={login.providers} pin={login.pin} />}
      {myRows.length > 0 && (
        <form action={specialLogout} className="text-center">
          <button className="text-sm text-slate-500 underline">로그아웃 (다른 이름으로 확인하기)</button>
        </form>
      )}
      </div>
    </div>
  );
}
