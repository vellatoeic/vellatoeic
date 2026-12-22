-- 알림(웹 푸시) 저장 표 (2026-12-22 Vella: 방송이 켜지면 알림 · 쌤이 전체/반/특정 학생에게 알림 보내기 · 학생은 '내 정보'에서 켜고 끄기). 새 표만 만들어요 · 지우는 것은 없어요.
-- push_subscriptions: 알림을 켠 기기(브라우저가 준 주소 + 열쇠). 개인번호(student_no)로 학생을 찾아요. is_admin = 쌤 기기.
-- push_log: 보낸 알림 기록(제목·내용·대상 요약·보낸 수). 서버(service_role)만 읽고 써요.

create table if not exists public.push_subscriptions (
  endpoint text primary key,
  p256dh text not null,
  auth text not null,
  student_no text,
  is_admin boolean not null default false,
  ua text,
  created_at timestamptz not null default now(),
  last_ok_at timestamptz
);
create index if not exists push_subscriptions_no_idx on public.push_subscriptions (student_no);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;
grant select, insert, update, delete on public.push_subscriptions to service_role;

create table if not exists public.push_log (
  id uuid primary key default gen_random_uuid(),
  sent_at timestamptz not null default now(),
  kind text not null default 'manual',
  title text not null,
  body text not null default '',
  url text,
  target text not null default '',
  total integer not null default 0,
  ok integer not null default 0
);
alter table public.push_log enable row level security;
revoke all on public.push_log from anon, authenticated;
grant select, insert, update, delete on public.push_log to service_role;

notify pgrst, 'reload schema';

select (select count(*) from public.push_subscriptions) as subs, (select count(*) from public.push_log) as logs;
