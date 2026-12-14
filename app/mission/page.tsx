import Icon from "@/components/Icon";
import { BLOG_URL, INSTAGRAM_URL, missionHasChat, missionTotal } from "@/lib/config";
import { chatRoomFor, type ChatRoom } from "@/lib/preCourse";
import { getSetting, type Mission } from "@/lib/db";
import { markMission } from "@/app/actions";
import { introDone as introDoneOf, missionCount, studentMission, type MissionStep } from "@/lib/mission";
import StudentLogin from "@/app/class/StudentLogin";
import { activeStudentApps } from "@/lib/student";
import IntroForm from "./IntroForm";
import { myProfileState } from "@/lib/profileServer";
import { phoneLabel } from "@/lib/profile";
import { safe } from "@/lib/safe";
import { studentStartDay } from "@/lib/studentDays";
import { classDaysOf } from "@/lib/classCalendar";
import { specialDay } from "@/lib/special";

export const dynamic = "force-dynamic";
export const metadata = { title: "첫 수업 미션 · vella_toeic", robots: { index: false } };

function Num({ done, n }: { done: boolean; n: number }) {
  return (
    <span className={`grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full font-jua ${done ? "bg-[#4cc38a] text-white" : "bg-[#e6f4fc] text-sky-deep"}`}>
      {done ? "✓" : n}
    </span>
  );
}

function Title({ title, sub }: { title: string; sub: string }) {
  return <p className="font-jua text-[17px] text-sky-ink">{title}<small className="block font-body text-xs text-[#7aa3bd]">{sub}</small></p>;
}

export default async function MissionPage() {
  const current = await studentMission();
  if (!current) {
    if ((await activeStudentApps()).loggedIn) {
      return <StudentLogin next="/mission" note="로그인 후 이용해 주세요." socialNote="로그인 후 이용해 주세요." />;
    }
    return <StudentLogin next="/mission" note="강의실과 같은 이름·비밀번호로 들어와요." socialNote="강의실과 같은 구글·카카오 계정으로 들어와요." />;
  }
  // 개강일 전에는 잠가요 (2026-12-14 Vella: 개강 전에 미리 하지 못하게, 개강일에 모든 반이 한꺼번에 열려요)
  if (!current.open) {
    return (
      <div className="mx-auto max-w-md space-y-3 pt-8">
        <h1 className="flex items-center justify-center gap-2 font-jua text-[26px] text-sky-ink"><Icon name="clipboard" size={36} />첫 수업 미션</h1>
        <section className="rounded-[20px] bg-white px-5 py-6 text-center shadow-[0_2px_0_#d5ecf9]">
          <p className="font-jua text-xl text-sky-ink">{current.start ? `${specialDay(current.start)} 개강일에 열려요` : "개강일에 열려요"}</p>
          <p className="mt-2 text-sm leading-relaxed text-[#6b93ad]">{Number(current.app.cohort.slice(5, 7))}월 첫 수업 미션은 개강일에 다 같이 해요.<br />그날 이 화면에서 바로 할 수 있어요 :)</p>
          <a href="/class" className="btn mt-4 w-full">강의실로 가기</a>
        </section>
      </div>
    );
  }
  // 휴대폰 번호: 전에 적은 번호(내 정보) 또는 불라방 신청서 번호를 미리 채워요
  const profileState = await safe("mission.profile", () => myProfileState(), null);
  const rawPhone = profileState?.profile?.phone ?? current.app.phone ?? "";
  const myPhone = rawPhone ? phoneLabel(rawPhone) : "";
  const { app, mission } = current;
  const blogUrl = await getSetting("blog_url");
  const count = missionCount(mission, app.cohort);
  const total = missionTotal(app.cohort);
  // 1월 수업부터 네 번째 미션: 그 달 단톡방 들어가기 (2026-12-08 Vella)
  const withChat = missionHasChat(app.cohort);
  const chat = withChat ? await safe("mission.chat", async () => chatRoomFor((await activeStudentApps()).apps), null as ChatRoom) : null;
  const chatDone = withChat && mission?.chat_cohort === app.cohort;
  const chatMonth = Number(app.cohort.slice(5, 7));
  // 안내 문구의 첫 수업일: 학생 첫 수업일 (중간 등록생은 신청 후 첫 수업일)
  const start = studentStartDay(await classDaysOf(app), app.created_at);
  const firstName = app.name.length > 1 ? app.name.slice(1) : app.name;

  const links: { step: MissionStep; n: number; title: string; sub: string; href: string; go: string; did: string }[] = [
    { step: "blog_at", n: 2, title: "블로그 서로이웃 추가", sub: "수업 자료를 보려면 '서로이웃'이어야 해요. 이웃 말고 서로이웃으로 신청해 주세요", href: blogUrl || BLOG_URL, go: "블로그 가기 ↗", did: "서로이웃 신청했어요 ✓" },
    { step: "insta_at", n: 3, title: "인스타 팔로우", sub: "@vella_toeic · 쌤과 연락할 수 있는 비상 연락망이에요", href: INSTAGRAM_URL, go: "인스타 가기 ↗", did: "팔로우했어요 ✓" },
  ];
  const introDone = introDoneOf(mission, app.cohort);
  // 이어 듣는 학생: 지난달 소개가 채워져 있고, 이번 달에 다시 저장해야 완료예요
  const introAgain = !introDone && !!mission?.intro_at;

  return (
    <div className="mx-auto max-w-md space-y-2.5 pt-8">
      <h1 className="flex items-center justify-center gap-2 font-jua text-[26px] text-sky-ink"><Icon name="clipboard" size={36} />첫 수업 미션</h1>
      <p className="text-center text-sm text-[#6b93ad]">{firstName}님, {total}개만 하면 웰컴 배지를 받아요!<br />{start ? `첫 수업(${specialDay(start)}) 시간에 다 같이 해요 :)` : "첫 수업 시간에 다 같이 해요 :)"}</p>

      <section className="mt-3 rounded-[20px] bg-white px-4 py-3.5 shadow-[0_2px_0_#d5ecf9]">
        <div className="flex items-center justify-between font-jua text-base text-sky-ink"><span>미션 진행</span><span>{count} / {total}</span></div>
        <div className="mt-2 h-3 overflow-hidden rounded-full bg-[#e6f4fc]">
          <i className="block h-full rounded-full bg-gradient-to-r from-[#79c6ef] to-[#b9a7ff]" style={{ width: `${Math.round((count / total) * 100)}%` }} />
        </div>
        <div className="mt-2.5 flex items-center gap-2.5 rounded-xl bg-[#f3efff] px-2.5 py-2 text-[12.5px] text-[#7a6aa8]">
          <span className={`grid h-[38px] w-[38px] shrink-0 place-items-center rounded-full border-[3px] border-white bg-[#e8f8ef] text-lg shadow-[0_2px_6px_rgba(31,90,128,.2)] ${count === total ? "" : "opacity-70 grayscale-[.6]"}`}><Icon name="wave" size={24} /></span>
          <span>{count === total ? <>미션 완료! 스티커판에 <b>웰컴 배지</b>가 붙었어요</> : <>{total}개 모두 완료하면 스티커판에 <b>웰컴 배지</b>가 붙어요</>}</span>
        </div>
      </section>

      <section className="rounded-[20px] bg-white px-4 py-3.5 shadow-[0_2px_0_#d5ecf9]">
        <div className="flex items-center gap-2.5">
          <Num done={introDone} n={1} />
          <Title title="나를 소개해요" sub="Vella쌤이 수업에 참고해요" />
          {introDone && <span className="ml-auto font-jua text-xs text-[#4cc38a]">완료!</span>}
        </div>
        {introDone ? (
          <details className="mt-2">
            <summary className="cursor-pointer text-sm text-[#7aa3bd]">소개 수정하기</summary>
            <IntroForm intro={introOf(mission, myPhone)} />
          </details>
        ) : (
          <>
            {introAgain && <p className="mt-2 rounded-xl bg-[#fff8dc] px-3 py-2 text-[13px] leading-relaxed text-[#8a6a00]">지난달에 쓴 내용을 채워 뒀어요. 바뀐 점수·목표만 고치고 <b>[저장하기]</b>를 눌러 주세요.</p>}
            <IntroForm intro={introOf(mission, myPhone)} />
          </>
        )}
      </section>

      {links.map((m) => {
        const done = !!mission?.[m.step];
        return (
          <section key={m.step} className={`rounded-[20px] bg-white px-4 py-3.5 shadow-[0_2px_0_#d5ecf9] ${done ? "opacity-75" : ""}`}>
            <div className="flex items-center gap-2.5">
              <Num done={done} n={m.n} />
              <Title title={m.title} sub={m.sub} />
              {done && <span className="ml-auto font-jua text-xs text-[#4cc38a]">완료!</span>}
            </div>
            {!done && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                {m.href
                  ? <a href={m.href} target="_blank" rel="noreferrer" className="grid place-items-center rounded-[14px] bg-[#eaf6fd] p-2.5 font-jua text-[14.5px] text-sky-ink">{m.go}</a>
                  : <span className="grid place-items-center rounded-[14px] bg-slate-50 p-2.5 text-center text-xs text-slate-400">링크 준비 중이에요</span>}
                <form action={markMission}>
                  <input type="hidden" name="step" value={m.step} />
                  <button className="w-full rounded-[14px] border-2 border-dashed border-sky-main bg-white p-2.5 font-jua text-[14.5px] text-sky-deep">{m.did}</button>
                </form>
              </div>
            )}
          </section>
        );
      })}

      {withChat && (
        <section className={`rounded-[20px] bg-white px-4 py-3.5 shadow-[0_2px_0_#d5ecf9] ${chatDone ? "opacity-75" : ""}`}>
          <div className="flex items-center gap-2.5">
            <Num done={chatDone} n={4} />
            <Title title={`${chatMonth}월 단톡방 들어가기`} sub="공지와 자료가 단톡방에 올라와요. 단톡방은 매달 새로 열려요" />
            {chatDone && <span className="ml-auto font-jua text-xs text-[#4cc38a]">완료!</span>}
          </div>
          {!chatDone && (chat?.state === "open" && chat.cohort === app.cohort ? (
            <>
              {chat.code && <p className="mt-2 text-center text-sm text-[#a7741a]">참여코드 <b className="font-jua text-lg tracking-widest">{chat.code}</b></p>}
              <div className="mt-2 grid grid-cols-2 gap-2">
                <a href={chat.url} target="_blank" rel="noreferrer" className="grid place-items-center rounded-[14px] bg-[#eaf6fd] p-2.5 font-jua text-[14.5px] text-sky-ink">단톡방 가기 ↗</a>
                <form action={markMission}>
                  <input type="hidden" name="step" value="chat" />
                  <button className="w-full rounded-[14px] border-2 border-dashed border-sky-main bg-white p-2.5 font-jua text-[14.5px] text-sky-deep">들어갔어요 ✓</button>
                </form>
              </div>
            </>
          ) : (
            <p className="mt-3 rounded-[14px] bg-slate-50 p-2.5 text-center text-xs text-slate-500">{chat?.state === "soon" ? `${specialDay(chat.opensOn)}부터 여기서 들어갈 수 있어요` : "단톡방 링크가 곧 여기에 올라와요"}</p>
          ))}
        </section>
      )}
    </div>
  );
}

function introOf(m: Mission | null, phone = "") {
  return {
    phone,
    prev_score: m?.prev_score ?? "",
    target_score: m?.target_score ?? "",
    exam_month: m?.exam_month ?? "",
    affiliation: m?.affiliation ?? "",
    instagram: m?.instagram ?? "",
    message: m?.message ?? "",
    heard_from: m?.heard_from ?? "",
  };
}
