-- 숙제 사이트 제출: 반별 숙제 글(homework_posts) + 숙제 사진 여러 장(homework.photos) + 비공개 보관함 homework
-- 새 표·새 칸·보관함만 추가해요. 기존 숙제 기록(별)은 그대로예요(여러 번 실행해도 안전).

begin;

-- 1) 쌤이 올리는 숙제 글: 기수 · 반(시작반 start / 문풀반 solve) · 수업일마다 하나. 속성반은 두 반 숙제를 모두 봐요.
create table if not exists public.homework_posts (
  cohort     text not null,
  course     text not null check (course in ('start', 'solve')),
  day        date not null,
  body       text not null,
  updated_at timestamptz not null default now(),
  primary key (cohort, course, day)
);
alter table public.homework_posts enable row level security;

-- 2) 학생이 올린 숙제 사진 경로 목록 (보관함 homework 안의 '기수/신청id/파일'). 예전 한 장짜리 photo_path 칸은 그대로 둬요.
alter table public.homework add column if not exists photos jsonb not null default '[]'::jsonb;

-- 3) 비공개 보관함 (이사한 새 프로젝트에 없을 수 있어서)
insert into storage.buckets (id, name, public) values ('homework', 'homework', false) on conflict (id) do nothing;

commit;

notify pgrst, 'reload schema';

select (select count(*) from public.homework_posts) as posts, (select count(*) from public.homework) as homework_rows, (select count(*) from storage.buckets where id = 'homework') as bucket;
