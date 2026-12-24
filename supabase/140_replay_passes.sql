-- 지난달 다시보기 수강권(replay_passes): 쌤이 학생에게 넣어 주는 '○월 시작반/문풀반 강의 다시보기' 권한과 끝나는 날. 새 표만 만들고 지우는 것은 없어요.
create table if not exists public.replay_passes (
  id uuid primary key default gen_random_uuid(),
  app_id uuid not null references public.applications(id) on delete cascade,
  cohort text not null,
  course text not null check (course in ('start', 'solve')),
  until date not null,
  created_at timestamptz not null default now(),
  unique (app_id, course)
);
create index if not exists replay_passes_cohort_idx on public.replay_passes (cohort);
alter table public.replay_passes enable row level security;

select count(*) as passes from public.replay_passes;
