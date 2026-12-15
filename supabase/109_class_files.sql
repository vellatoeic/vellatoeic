-- 자료실 자료(class_files): 쌤이 올리는 자료의 제목 + 구글 드라이브 링크를 수강 월·반별로 저장해요. 그 달 납부 완료 수강생에게만 열려요. 새 표만 만들고 지우는 것은 없어요.
create table if not exists public.class_files (
  id uuid primary key default gen_random_uuid(),
  cohort text not null,
  course text,
  title text not null,
  link_url text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists class_files_cohort_idx on public.class_files (cohort);
alter table public.class_files enable row level security;

select count(*) as files from public.class_files;
