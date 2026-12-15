import Icon from "@/components/Icon";
import { isAdmin } from "@/lib/auth";
import { currentCohort, isPreview, listAudios, listClassFiles, roundFor } from "@/lib/db";
import { BOOKS, cohortLabel, todayKST } from "@/lib/config";
import { AUDIO_BOOKS, audioExpiresOn } from "@/lib/audio";
import { addAudioLink, addClassFileLink, cleanupExpiredAudios, moveAudio, removeAudio, removeClassFile } from "@/app/actions";
import { FILE_TARGETS, fileTarget } from "@/lib/classFiles";
import { isDriveLink } from "@/lib/materialLink";
import AdminTabs from "../AdminTabs";
import LoginForm from "../LoginForm";
import CloseOnSubmitForm from "../CloseOnSubmitForm";
import LinkForm from "../LinkForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "자료실 · LC 음원 · vella_toeic", robots: { index: false } };


export default async function AudioAdmin({ searchParams }: { searchParams: Promise<{ c?: string; k?: string; w?: string }> }) {
  if (!(await isAdmin())) return <LoginForm preview={isPreview} />;
  const now = await currentCohort();
  const { c = now, k = "", w = "" } = await searchParams;
  const target = fileTarget(w) ?? "";
  const cohort = /^\d{4}-\d{2}$/.test(c) ? c : now;
  // 처음 열면 그 기수 교재 회차의 LC 교재를 보여줘요.
  const book = k === "lc1" || k === "lc2" ? k : (await roundFor(cohort)) === 1 ? "lc1" : "lc2";
  const all = await listAudios();
  const list = all.filter((a) => a.cohort === cohort && a.book === book);
  const today = todayKST();
  const files = await listClassFiles([cohort]);

  const usage = [...new Set(all.map((a) => a.cohort))].sort().reverse().map((co) => ({ cohort: co, count: all.filter((a) => a.cohort === co).length }));
  const expired = (await Promise.all([...new Set(all.map((a) => a.cohort))].map(async (co) => {
    const end = await audioExpiresOn(co);
    return end && end < today ? all.filter((a) => a.cohort === co) : [];
  }))).flat();

  const tab = (on: boolean) => `rounded-full px-4 py-2 text-sm font-bold ${on ? "bg-sky-deep text-white" : "bg-white text-sky-ink"}`;

  return (
    <div className="space-y-6 pt-8">
      <AdminTabs active="audio" />

      <div className="card space-y-3 !p-4">
        <form className="flex flex-wrap items-end gap-2">
          <label><span className="label">기수</span><input type="month" name="c" defaultValue={cohort} className="input !py-2" /></label>
          <input type="hidden" name="k" value={book} />
          <button className="btn-ghost !py-2 text-sm">기수 보기</button>
        </form>
        <div className="flex gap-2">
          {AUDIO_BOOKS.map((b) => (
            <a key={b} href={`/admin/audio?c=${cohort}&k=${b}`} className={tab(book === b)}>{BOOKS[b]} 교재</a>
          ))}
        </div>
        <p className="text-xs text-slate-500">신청 교재에 이 LC 교재가 있는 학생(시작반·문풀반·속성반 공통)에게 보여요. RC 단과 학생에게는 보이지 않아요.</p>
      </div>

      {/* 자료실 자료 (SQL 109, 2026-12-16 Vella): 그 달 납부 완료 수강생에게만 자료실(/class/files)에서 열려요 */}
      <section className="card space-y-3">
        <h2 className="font-jua text-2xl text-sky-ink">{cohortLabel(cohort)} 자료실 자료 <span className="text-base text-slate-400">· {files.length}개</span></h2>
        <p className="text-sm text-slate-600">제목과 구글 드라이브 링크를 넣으면 <b className="text-sky-ink">그 달 수강생(납부 완료 · 개강일부터 다음 달 개강 전날까지)</b>에게만 자료실에 보여요. 비수강생·지난달 학생에게는 &apos;수강생만 볼 수 있어요&apos; 안내가 나와요.</p>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-slate-500">누구에게:</span>
          {FILE_TARGETS.map(([v, label]) => <a key={v || "all"} href={`/admin/audio?c=${cohort}&k=${book}&w=${v}`} className={tab(target === v)}>{label}</a>)}
          <span className="text-xs text-slate-400">(속성반은 시작반·문풀반 자료를 모두 봐요)</span>
        </div>
        <LinkForm action={addClassFileLink} hidden={{ cohort, course: target }} titlePlaceholder="제목 (예: PART 5 정리 자료)" />
        {files.length === 0 ? <p className="text-sm text-slate-500">아직 올린 자료가 없어요.</p> : (
          <ol className="divide-y divide-sky-soft">
            {files.map((f, i) => (
              <li key={f.id} className="flex items-center gap-2 py-2">
                <span className="font-jua w-7 shrink-0 text-center text-sky-deep">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate"><a href={f.link_url} target="_blank" rel="noreferrer" className="underline decoration-sky-main underline-offset-2"><Icon name="link" size={16} className="mr-1" />{f.title}</a></span>
                <span className="shrink-0 rounded-full bg-sky-soft px-2 py-0.5 text-xs font-bold text-sky-ink">{FILE_TARGETS.find(([v]) => v === (f.course ?? ""))?.[1] ?? "모든 반"}</span>
                <details className="relative text-sm">
                  <summary className="cursor-pointer list-none text-red-400">삭제</summary>
                  <CloseOnSubmitForm action={removeClassFile} className="absolute right-0 z-10 mt-1">
                    <input type="hidden" name="id" value={f.id} />
                    <button className="whitespace-nowrap rounded-xl bg-red-50 px-3 py-1.5 font-bold text-red-600 shadow">정말 삭제</button>
                  </CloseOnSubmitForm>
                </details>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="card space-y-4">
        <h2 className="font-jua text-2xl text-sky-ink">{cohortLabel(cohort)} {BOOKS[book]} 음원 <span className="text-base text-slate-400">· {list.length}개</span></h2>
        <p className="rounded-2xl bg-amber-50 px-4 py-2.5 text-sm font-bold text-amber-800"><Icon name="pin" size={18} className="mr-1" />음원은 구글 드라이브 링크로만 등록 (공유: 링크가 있는 모든 사용자)</p>
        <LinkForm action={addAudioLink} hidden={{ cohort, book }} titlePlaceholder="제목 (예: PART 1)" />
        {list.length === 0 ? <p className="text-sm text-slate-500">아직 등록한 음원이 없어요.</p> : (
          <ol className="divide-y divide-sky-soft">
            {list.map((a, i) => (
              <li key={a.id} className="flex items-center gap-2 py-2">
                <span className="font-jua w-7 shrink-0 text-center text-sky-deep">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate">
                  {a.link_url
                    ? <a href={a.link_url} target="_blank" rel="noreferrer" className="underline decoration-sky-main underline-offset-2"><Icon name="link" size={16} className="mr-1" />{a.title}</a>
                    : <>{a.title} <span className="text-xs font-bold text-amber-600">예전 파일 (이사 후 없음 → 링크로 다시 등록하고 삭제해 주세요)</span></>}
                  {a.link_url && !isDriveLink(a.link_url) && <span className="ml-1 text-xs text-amber-600">구글 드라이브 링크가 아니에요</span>}
                </span>
                <form action={moveAudio} className="flex gap-1">
                  <input type="hidden" name="id" value={a.id} />
                  <button name="dir" value="up" disabled={i === 0} className="rounded-lg bg-sky-soft px-2 py-1 text-sm disabled:opacity-30" aria-label="위로">▲</button>
                  <button name="dir" value="down" disabled={i === list.length - 1} className="rounded-lg bg-sky-soft px-2 py-1 text-sm disabled:opacity-30" aria-label="아래로">▼</button>
                </form>
                <details className="relative text-sm">
                  <summary className="cursor-pointer list-none text-red-400">삭제</summary>
                  <CloseOnSubmitForm action={removeAudio} className="absolute right-0 z-10 mt-1">
                    <input type="hidden" name="id" value={a.id} />
                    <button className="whitespace-nowrap rounded-xl bg-red-50 px-3 py-1.5 font-bold text-red-600 shadow">정말 삭제</button>
                  </CloseOnSubmitForm>
                </details>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="card space-y-3">
        <h3 className="font-jua text-xl text-sky-ink">기수별 음원</h3>
        <p className="text-sm text-slate-600">음원 파일은 구글 드라이브에 있어요. 사이트에는 제목과 링크만 저장해요.</p>
        <p className="text-xs text-slate-500">학생은 반 첫 수업일(또는 납부일)부터 종강일까지 받아요. 종강 7일 전 이후에 납부한 학생은 납부일부터 7일. 모든 학생 기간이 끝나고 7일 뒤 목록이 자동 정리돼요.</p>
        {usage.length > 0 && (
          <ul className="text-sm text-slate-600">
            {usage.map((u) => <li key={u.cohort}>{cohortLabel(u.cohort)} · {u.count}개</li>)}
          </ul>
        )}
        <form action={cleanupExpiredAudios} className="rounded-2xl bg-sky-soft p-3 text-sm">
          <p className="text-slate-600">그 기수 모든 학생의 다운로드 기간(종강일까지, 연장 포함)이 끝난 음원 <b>{expired.length}개</b></p>
          <button disabled={expired.length === 0} className="btn mt-2 !py-2 !text-sm">기간 지난 음원 목록 정리</button>
        </form>
      </section>
    </div>
  );
}
