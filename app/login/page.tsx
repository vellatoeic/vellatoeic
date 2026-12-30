import { redirect } from "next/navigation";
import { getPendingLink } from "@/lib/auth";
import { getSetting } from "@/lib/db";
import { PROVIDER_LABEL, safeNext } from "@/lib/socialLogin";
import { myZone } from "@/lib/zones";
import { browseOnly, cancelLink, startFresh } from "@/app/actions";
import { PIN_LINK_UNTIL, todayKST } from "@/lib/config";
import StudentLogin from "@/app/class/StudentLogin";
import SocialButtons from "@/components/SocialButtons";
import { loginSetup } from "@/lib/socialServer";
import LinkForm from "./LinkForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "로그인 · vella_toeic", robots: { index: false } };

// 머리의 [로그인] 버튼이 오는 곳 + 구글·카카오로 처음 들어온 학생의 '처음 한 번 연결' 화면
// - 이미 로그인했으면 알맞은 화면(관리자 / 신청 후 / 신청 전)으로 바로 보내요 (lib/zones.ts)
// - 구글·카카오로 처음 들어왔으면: 이름+비밀번호로 예전 신청을 한 번만 연결하거나, 처음이면 신청서로
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; e?: string }> }) {
  const { next: rawNext, e } = await searchParams;
  const next = safeNext(rawNext);
  const pending = await getPendingLink();
  if (!pending) {
    const { zone } = await myZone();
    if (zone !== "visitor" && zone !== "linking" && e !== "fail") redirect(next);
    return <StudentLogin next={rawNext ? next : undefined} error={e} />;
  }
  const label = PROVIDER_LABEL[pending.p];
  const others = (await loginSetup()).providers.filter((p) => p !== pending.p);
  const who = pending.email ?? pending.nick;
  const channel = await getSetting("kakao_channel_url");

  const linkOpen = todayKST() <= PIN_LINK_UNTIL; // '전에 이름+비밀번호로 신청했어요' 칸은 이 날짜까지만
  const [, lm, ld] = PIN_LINK_UNTIL.split("-").map(Number);

  // 한 화면에 한 질문: 등록한 학생인지 / 둘러보러 왔는지. 예전(이름+비밀번호) 신청 연결은 작게 접어 둬요.
  return (
    <div className="mx-auto max-w-md space-y-4 pt-8">
      <div className="text-center">
        <h1 className="font-jua text-3xl text-sky-ink">어떻게 오셨어요?</h1>
        <p className="mt-2 text-sm text-slate-500">{label} 계정{who ? ` (${who})` : ""}으로 로그인했어요.</p>
      </div>

      <form action={startFresh} className="card space-y-3 !border-sky-deep">
        <input type="hidden" name="next" value={next} />
        <div>
          <h2 className="font-jua text-xl text-sky-ink">학원 등록을 마쳤어요</h2>
          <p className="mt-1 text-sm text-slate-600">YBM 수강증 캡처만 올리면 반이 자동으로 등록돼요.</p>
        </div>
        <button className="btn w-full">교재 신청하러 가기</button>
      </form>

      {others.length > 0 && (
        <section className="card space-y-3">
          <div>
            <h2 className="font-jua text-xl text-sky-ink">전에 {others.map((p) => PROVIDER_LABEL[p]).join(" · ")}로 신청했어요</h2>
            <p className="mt-1 text-sm text-slate-600">{others.map((p) => PROVIDER_LABEL[p]).join(" · ")}로 로그인해서 <b className="text-sky-ink">계정을 하나로 합쳐 주세요.</b> 그다음부터는 둘 중 아무거나 눌러도 내 강의실로 들어와요.</p>
          </div>
          {e === "nomerge" && <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-bold text-red-600">그 계정에도 교재 신청 기록이 없어요. 신청할 때 쓴 계정이 맞는지 확인해 주세요.</p>}
          <SocialButtons providers={others} next={next} merge />
        </section>
      )}

      <form action={browseOnly} className="card space-y-3">
        <div>
          <h2 className="font-jua text-xl text-sky-ink">둘러보러 왔어요</h2>
          <p className="mt-1 text-sm text-slate-600">아직 학원 등록 전이에요. 반 소개와 시간표를 볼게요.</p>
        </div>
        <button className="btn-ghost w-full">홈페이지 둘러보기</button>
      </form>

      {linkOpen ? (
        <details className="rounded-2xl bg-slate-50 px-4 py-3">
          <summary className="cursor-pointer text-sm font-bold text-slate-600">전에 이름 + 비밀번호로 신청했어요 <span className="font-normal text-slate-400">· {lm}/{ld}까지</span></summary>
          <div className="mt-3 space-y-3">
            <p className="text-sm text-slate-600">신청할 때 정한 <b>이름과 비밀번호 4자리</b>를 한 번만 입력하면 연결돼요. 다음부터는 {label} 버튼만 누르면 돼요.</p>
            <LinkForm next={next} />
            <p className="text-xs text-slate-500">
              비밀번호가 기억나지 않으면 Vella쌤에게 알려 주세요.
              {channel && <> <a href={channel} target="_blank" rel="noreferrer" className="text-sky-deep underline">카톡 채널 열기 ↗</a></>}
            </p>
          </div>
        </details>
      ) : (
        <p className="text-center text-xs text-slate-400">전에 이름 + 비밀번호로 신청했는데 강의실이 안 보이면 Vella쌤에게 알려 주세요.</p>
      )}

      <form action={cancelLink} className="text-center">
        <button className="text-sm text-slate-500 underline">다른 계정으로 로그인하기</button>
      </form>
    </div>
  );
}
