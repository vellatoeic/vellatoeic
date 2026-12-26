// 자료실 자료 규칙 (2026-12-16 Vella: 그 달 실제 수강생만 · 비수강생·졸업생은 못 봐요). 화면 app/class/files, 주소 app/class/files/[id].
import { canWatch } from "@/lib/access";
import { canViewNow } from "@/lib/viewWindow";

// storage_path가 있으면 사이트 비공개 보관함 파일(SQL 116, 2026-12-16 Vella: 드라이브 링크 대신 직접 올리기), 없으면 예전 드라이브 링크(link_url)
export type ClassFile = { id: string; cohort: string; course: string | null; title: string; link_url: string; storage_path?: string | null; file_name?: string | null; size_bytes?: number; sort_order: number; created_at: string };

export const FILE_TARGETS = [["", "모든 반"], ["start", "시작반"], ["solve", "문풀반"]] as const;
export const fileTarget = (v: string | null | undefined) => (v === "start" || v === "solve" ? v : null);

type AppLike = { id?: string; cohort: string; course: string; status: string };
type Win = { until: string; openAt?: string | null };

// 이 신청으로 그 달 자료실을 볼 수 있는지: 납부 완료 + 그 달 강의실이 열려 있는 동안(개강일 오전 9시 ~ 종강일 · 연장권 학생은 연장 날짜)
export const fileCohortOpen = (a: AppLike, win: Win | undefined, today: string, nowMs = Date.now()) =>
  canWatch(a as never) && !!win && canViewNow(win, today, nowMs);

// 기간 표는 신청 id(viewInfo: 종강일까지 · 연장권 학생은 연장 날짜까지) 또는 기수로 찾아요
export const winOf = (windows: Map<string, Win>, a: AppLike) => (a.id ? windows.get(a.id) : undefined) ?? windows.get(a.cohort);

// 그 자료가 이 신청의 것인지: 같은 달 + (모든 반 자료 | 같은 반 | 속성반은 시작반·문풀반 자료 모두)
export const fileFor = (a: AppLike, f: Pick<ClassFile, "cohort" | "course">) =>
  a.cohort === f.cohort && (!f.course || a.course === f.course || a.course === "intensive");

export const canSeeFile = (apps: AppLike[], f: Pick<ClassFile, "cohort" | "course">, windows: Map<string, Win>, today: string, nowMs = Date.now()) =>
  apps.some((a) => fileFor(a, f) && fileCohortOpen(a, winOf(windows, a), today, nowMs));
