-- 한 계정을 몇 대에서 쓰는지 적는 표(login_devices)를 새로 만들고, 수강증 글자 읽기 한 달 상한을 400장에서 700장으로 올려요(1월 신청이 몰릴 때 대비). 지우는 것은 없어요.
create table if not exists public.login_devices (
  student_no text not null,
  device_id uuid not null,
  os text not null,
  via text not null,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  primary key (student_no, device_id)
);
alter table public.login_devices enable row level security;

update public.settings set value = '700' where key = 'receipt_ocr_cap' and value = '400';

select key, value from public.settings where key = 'receipt_ocr_cap';
