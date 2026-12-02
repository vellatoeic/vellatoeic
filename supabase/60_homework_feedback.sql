-- 숙제 사진 코멘트(쌤이 사진의 한 지점을 눌러 남기는 피드백) 표 추가 + 12/2(DAY 2) 문풀반 숙제 글 올리기(이미 있으면 그대로)
-- 새 표와 숙제 글 1개만 추가해요. 지우는 것은 없어요(여러 번 실행해도 안전).

begin;

-- 숙제 사진 위 한 지점(x·y = 사진 안 위치 0~1)에 남긴 코멘트. 학생은 자기 사진의 코멘트만 봐요.
create table if not exists public.homework_feedback (
  id         uuid primary key default gen_random_uuid(),
  app_id     uuid not null references public.applications(id) on delete cascade,
  day        date not null,
  photo_path text not null,
  x          real not null check (x >= 0 and x <= 1),
  y          real not null check (y >= 0 and y <= 1),
  body       text not null,
  created_at timestamptz not null default now()
);
create index if not exists homework_feedback_app_idx on public.homework_feedback (app_id, day);
alter table public.homework_feedback enable row level security;

insert into public.homework_posts (cohort, course, day, body) values
  ('2026-12', 'solve', '2026-12-02', E'RC\n\n1. 문제집 PART 5\n틀린문제 오답노트 작성\n(LC 교재 뒷편에 오답노트 있습니다-!)\n▶ 오답노트를 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n(오답노트 작성법은 단톡방 안내를 확인해 주세요)\n\n2. 문제집 TEST 22 풀기\n답안은 아래 [답안 확인]에서 확인 후 채점\n\n3. 단어일기 DAY 2\n(본 교재 뒷편에 있습니다-!)\n모두 암기해오기\n\nLC\n\n1. 10p\n핵심어휘 ''동사 위주'' 암기\n\n2. 11p\n해석하기\n스크립트 보지 않고 음원을 들으며 해석\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기')
on conflict (cohort, course, day) do nothing;

commit;

notify pgrst, 'reload schema';

select course, day, length(body) as chars from public.homework_posts where cohort = '2026-12' order by day, course;
select key, left(value, 70) as value from public.settings where key like 'answer_url:2026-12:%';
select h.day, count(*) as records, count(*) filter (where jsonb_array_length(h.photos) > 0) as with_photos from public.homework h join public.applications a on a.id = h.app_id where a.cohort = '2026-12' group by 1 order by 1;
select count(*) as files_in_bucket from storage.objects where bucket_id = 'homework';
