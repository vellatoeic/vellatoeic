import "server-only";
import { getSetting, getStudentProfiles, listApplications, saveStudentNote, setSetting } from "./db";
import { notesToCopy, parseWatch, WATCH_KEY } from "./studentWatch";

// '따로 확인할 학생'에 적어 둔 내용 → 신청이 들어오면 그 학생의 특이사항으로 (관리 화면을 열 때, 학생마다 한 번)
export async function syncWatchNotes() {
  const list = parseWatch(await getSetting(WATCH_KEY));
  const todo = list.filter((e) => !e.noted && e.note.trim());
  if (todo.length === 0) return;
  const apps = (await listApplications()).filter((a) => todo.some((e) => e.cohort === a.cohort));
  const nos = [...new Set(apps.filter((a) => todo.some((e) => e.name === a.name)).map((a) => a.student_no).filter((x): x is string => !!x))];
  const current = new Map((await getStudentProfiles(nos)).map((p) => [p.student_no, p.admin_note ?? ""]));
  const moves = notesToCopy(todo, apps, current);
  if (moves.length === 0) return;
  for (const m of moves) await saveStudentNote(m.no, m.note);
  const moved = new Set(moves.map((m) => m.entry));
  await setSetting(WATCH_KEY, JSON.stringify(list.map((e) => (moved.has(e) ? { ...e, noted: true } : e))));
}
