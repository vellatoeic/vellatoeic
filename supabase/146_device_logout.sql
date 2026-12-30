-- 한 계정을 3대 이상에서 쓰면 오래된 기기를 로그아웃시키는 표시 칸(login_devices.revoked_at)을 더해요. 지우는 것은 없어요.
alter table public.login_devices add column if not exists revoked_at timestamptz;
create index if not exists login_devices_device_idx on public.login_devices (device_id) where revoked_at is not null;

select count(*) as devices from public.login_devices;
