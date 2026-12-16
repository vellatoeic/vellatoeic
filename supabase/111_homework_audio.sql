-- 녹음 숙제 (2026-12-16 Vella): 숙제 기록에 녹음 파일 경로·길이·시각 + '아직 덜 낸 것'(pending: audio = 사진만 냄 · photo = 녹음만 냄). 녹음 숙제가 있는 날은 사진 + 녹음 둘 다 내야 별.
alter table public.homework add column if not exists audio_path text;
alter table public.homework add column if not exists audio_secs integer;
alter table public.homework add column if not exists audio_at timestamptz;
alter table public.homework add column if not exists pending text;
select count(*) as homework_rows, count(pending) as pending_rows, count(audio_path) as audio_rows from public.homework;
