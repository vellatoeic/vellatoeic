-- 관리 [운영] 잠재 고객 관리: 사람(카카오·구글 계정 번호)마다 상태(연락 전·연락함·등록함·관심 없음)와 쌤 메모를 적는 표를 새로 만들어요. 지우는 것은 없어요.
create table if not exists public.lead_notes (
  account_id text primary key,
  status text not null default 'todo' check (status in ('todo', 'contacted', 'joined', 'pass')),
  note text,
  updated_at timestamptz not null default now()
);
alter table public.lead_notes enable row level security;

select (select count(*) from public.prospects) as prospects, (select count(*) from public.prospects where news_opt_in) as news_ok, (select count(distinct account_id) from public.login_links) as accounts, (select count(distinct l.account_id) from public.login_links l where not exists (select 1 from public.applications a where a.account_id = l.account_id) and not exists (select 1 from public.prospects p where p.account_id = l.account_id)) as signup_only;
