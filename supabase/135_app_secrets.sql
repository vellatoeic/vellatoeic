-- 유튜브 방송 자동 연결용 저장 표 (2026-12-22 Vella: 방송을 켜면 사이트가 링크를 자동으로 올리기). 새 표만 만들어요 · 지우는 것은 없어요.
-- app_secrets: 유튜브 읽기 전용 연결 정보(암호화해서 저장) · 마지막 확인 시각. settings 표와 따로 둬서 화면 설정을 읽을 때 함께 읽히지 않아요.
-- 서버(service_role)만 읽고 써요 (RLS 켬 · 정책 없음).

create table if not exists public.app_secrets (
  key text primary key,
  value text not null default '',
  updated_at timestamptz not null default now()
);
alter table public.app_secrets enable row level security;
revoke all on public.app_secrets from anon, authenticated;
grant select, insert, update, delete on public.app_secrets to service_role;

notify pgrst, 'reload schema';

select count(*) as secrets from public.app_secrets;
select count(*) as lectures, count(*) filter (where class_day is not null and class_day <> (created_at + interval '9 hours')::date) as day_differs from public.lectures;
