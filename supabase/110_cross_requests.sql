-- 교차수강 신청(cross_requests): 방학 달 현장 학생이 '○월 ○일은 다른 시간대로 들을게요'를 하루씩 신청해요(자리 있으면 바로 확정). 새 표만 만들고 지우는 것은 없어요.
create table if not exists public.cross_requests (
  id uuid primary key default gen_random_uuid(),
  app_id uuid not null references public.applications(id) on delete cascade,
  cohort text not null,
  day date not null,
  slot text not null,
  created_at timestamptz not null default now(),
  unique (app_id, day)
);
create index if not exists cross_requests_cohort_day_idx on public.cross_requests (cohort, day);
alter table public.cross_requests enable row level security;

select count(*) as requests from public.cross_requests;
