-- 녹음 숙제를 1~4번으로 나눠 제출 (2026-12-16 Vella: 녹음은 총 4개 · 녹음마다 30초 이상): homework.audios = [{n, path, secs, at}] 목록. 먼저 한 파일로 낸 녹음(audio_path)은 그대로 두고 '다 낸 것'으로 봐요.
alter table public.homework add column if not exists audios jsonb not null default '[]'::jsonb;
select count(*) filter (where audio_path is not null) as single_recordings, count(*) filter (where pending is not null) as pending_rows, count(*) filter (where day = '2026-12-16') as rows_1216 from public.homework;
select a.name, h.day, h.audio_secs, h.pending, jsonb_array_length(h.photos) as photos from public.homework h join public.applications a on a.id = h.app_id where h.audio_path is not null or h.pending is not null order by h.day;
