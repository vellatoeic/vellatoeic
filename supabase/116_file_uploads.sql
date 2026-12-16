-- 자료실 자료 · LC 음원을 구글 드라이브 링크 대신 사이트 비공개 보관함(lc-audio)에 직접 올려요 (2026-12-16 Vella: 외부인은 자료를 절대 볼 수 없게). 칸만 더하고 지우는 것은 없어요.
alter table public.class_files add column if not exists storage_path text;
alter table public.class_files add column if not exists file_name text;
alter table public.class_files add column if not exists size_bytes bigint not null default 0;
alter table public.lc_audios add column if not exists file_name text;
-- 파일 하나 최대 200MB (보관함은 비공개 그대로)
update storage.buckets set file_size_limit = 209715200, public = false where id = 'lc-audio';
select id, public, file_size_limit from storage.buckets where id = 'lc-audio';
