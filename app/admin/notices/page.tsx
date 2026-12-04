import IconText from "@/components/IconText";
import Icon from "@/components/Icon";
import { isAdmin } from "@/lib/auth";
import { currentCohort, isPreview, listCohortApplications, listNoticeReads, listNotices } from "@/lib/db";
import { COURSES, TRACKS, KINDS, TIME_SLOTS, todayKST } from "@/lib/config";
import { isActive } from "@/lib/access";
import { isLive, noticeEnded, noticeMatches, sortNotices, TRACK_GROUP_LABEL, type NoticeTarget } from "@/lib/notices";
import { specialDay } from "@/lib/special";
import { deleteNoticeAction } from "@/app/actions";
import AdminTabs from "../AdminTabs";
import LoginForm from "../LoginForm";
import CloseOnSubmitForm from "../CloseOnSubmitForm";
import NoticeEditor from "./NoticeEditor";
import { classCohortNow } from "@/lib/classCohort";
import { shiftMonth } from "@/lib/signupMonths";

export const dynamic = "force-dynamic";
export const metadata = { title: "공지 · vella_toeic", robots: { index: false } };

const COURSE_LABEL = { start: "시작반", solve: "문풀반", intensive: "속성반" } as const;

function describe(targets: NoticeTarget[], cohort?: string | null) {
  if (targets.length === 0) return cohort ? "모든 반" : "전체 (방문자 포함)";
  return targets.map((t) => [
    t.courses?.length ? t.courses.map((c) => COURSE_LABEL[c]).join("·") : "모든 반",
    t.tracks?.length ? t.tracks.map((x) => TRACK_GROUP_LABEL[x]).join("·") : "",
    t.kinds?.length ? t.kinds.map((k) => KINDS[k].short).join("·") : "",
    t.slots?.length ? t.slots.map((s) => TIME_SLOTS[s]).join("·") : "",
  ].filter(Boolean).join(" ")).join("  또는  ");
}

export default async function NoticesAdmin({ searchParams }: { searchParams: Promise<{ old?: string }> }) {
  const { old } = await searchParams;
  if (!(await isAdmin())) return <LoginForm preview={isPreview} />;
  const today = todayKST();
  const [y, m] = today.split("-").map(Number);
  const monthEnd = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  const cohort = await classCohortNow(); // 공지 대상: 지금 수업 중인 기수
  const [notices, apps, reads] = await Promise.all([listNotices(), listCohortApplications(cohort), listNoticeReads()]);
  // 대상 인원: 수업 기수의 환불되지 않은 신청 (학생 1명 = 신청 1건). 수강 월을 고른 공지는 그 달 신청으로 세요.
  const people = apps.filter(isActive);
  const noticeMonths = [...new Set(notices.flatMap((n) => (n.cohort && n.cohort !== cohort ? [n.cohort] : [])))];
  const peopleByMonth = new Map<string, typeof people>([[cohort, people], ...await Promise.all(noticeMonths.map(async (m) => [m, (await listCohortApplications(m)).filter(isActive)] as [string, typeof people]))]);
  // 공지 편집기 '대상 수강 월': 지난달 · 수업 중 · 다음 달 (기본 = 지금 수업 중인 달)
  const months = [shiftMonth(cohort, -1), cohort, shiftMonth(cohort, 1)];
  // 끝난 일반 공지는 기본으로 숨겨요 (기록은 보관, '지난 공지 보기'로만)
  const ended = notices.filter((n) => noticeEnded(n, today));
  const shown = old ? notices : notices.filter((n) => !noticeEnded(n, today));

  return (
    <div className="space-y-5 pt-8">
      <AdminTabs active="notices" />
      <a href="/admin/notices/preview" className="flex items-center justify-between gap-3 rounded-3xl bg-white px-5 py-4 shadow-sm"><span><b className="block font-jua text-lg text-sky-ink">매달 반복 공지 미리보기</b><span className="text-sm text-slate-500">스터디 안내가 학생에게 뜨는 모양 · 언제부터 · 누구에게</span></span><span className="shrink-0 font-bold text-sky-deep">보기 →</span></a>

      <details className="card">
        <summary className="font-jua cursor-pointer text-lg text-sky-ink">+ 새 공지 쓰기</summary>
        <div className="mt-4"><NoticeEditor today={today} monthEnd={monthEnd} months={months} defaultCohort={cohort} /></div>
      </details>

      {ended.length > 0 && (
        <p className="flex flex-wrap items-center gap-2 rounded-2xl bg-slate-50 px-4 py-2.5 text-sm text-slate-500">
          <Icon name="parcel" size={16} className="mr-1" />끝난 공지 {ended.length}개 {old ? "도 함께 보고 있어요" : "는 숨겨 뒀어요 (기록은 보관)"}
          <a href={old ? "/admin/notices" : "/admin/notices?old=1"} className="ml-auto font-bold text-sky-deep underline">{old ? "끝난 공지 숨기기" : "지난 공지 보기"}</a>
        </p>
      )}

      {shown.length === 0 && <p className="card text-center text-slate-500">{notices.length === 0 ? "아직 공지가 없어요." : "게시 중이거나 예정된 공지가 없어요."}</p>}

      {sortNotices(shown).map((n) => {
        const audience = (n.cohort ? peopleByMonth.get(n.cohort) ?? [] : people).filter((a) => noticeMatches(n, [a]));
        // 매달 반복 공지는 이번 기수에 확인한 기록만 세요
        const readSet = new Set(reads.filter((r) => r.notice_id === n.id && (!n.repeat_monthly || r.cohort === cohort)).map((r) => r.app_id));
        const unread = audience.filter((a) => !readSet.has(a.id));
        return (
          <section key={n.id} className="card space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-jua text-xl text-sky-ink">{n.pinned && <Icon name="pin" size={18} className="mr-1" />}<IconText text={n.title} /></p>
                <p className="text-sm text-slate-500">
                  {n.repeat_monthly
                    ? <><Icon name="repeat" size={16} className="mr-1" />매달 반복 · 개강일부터 {n.repeat_days ?? 7}일 · {specialDay(n.starts_on)}부터</>
                    : <>{specialDay(n.starts_on)} ~ {specialDay(n.ends_on)} · {isLive(n, today) ? "게시 중" : n.starts_on > today ? "게시 예정" : "게시 끝"}</>} · {n.popup ? "팝업 O" : "팝업 X"}
                </p>
                <p className="text-sm text-slate-500">대상: {n.cohort && <b className="mr-1 rounded-full bg-sky-soft px-2 py-0.5 text-sky-ink">{Number(n.cohort.slice(5, 7))}월 수강생</b>}{describe(n.targets, n.cohort)}</p>
              </div>
              <p className="text-right text-sm text-slate-500">확인 <b className="font-jua text-2xl text-sky-ink">{audience.length - unread.length}</b> / {audience.length}명</p>
            </div>
            {unread.length > 0 && (
              <details className="rounded-2xl bg-amber-50 p-3 text-sm">
                <summary className="cursor-pointer font-bold text-amber-700">미확인 {unread.length}명 보기</summary>
                <p className="mt-2 text-slate-700">{unread.sort((a, b) => a.name.localeCompare(b.name, "ko")).map((a) => `${a.name}(${COURSES[a.course].label} ${TRACKS[a.track]}·${KINDS[a.kind].short}${a.slot ? `·${TIME_SLOTS[a.slot]}` : ""})`).join(", ")}</p>
              </details>
            )}
            <details>
              <summary className="cursor-pointer text-sm text-slate-500">수정</summary>
              <div className="mt-3"><NoticeEditor notice={n} today={today} monthEnd={monthEnd} months={months} defaultCohort={cohort} /></div>
            </details>
            <details className="text-sm">
              <summary className="cursor-pointer text-red-400">삭제</summary>
              <CloseOnSubmitForm action={deleteNoticeAction} className="mt-2">
                <input type="hidden" name="id" value={n.id} />
                <button className="rounded-xl bg-red-50 px-3 py-2 font-bold text-red-600">이 공지와 확인 기록 삭제 (되돌릴 수 없어요)</button>
              </CloseOnSubmitForm>
            </details>
          </section>
        );
      })}
    </div>
  );
}
