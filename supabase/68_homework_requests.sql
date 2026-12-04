-- 12/4(DAY 4) 시작반 숙제 글 올리기(이미 있으면 그대로) + '풀이 듣고 싶은 문제' 표(homework_requests): 학생이 숙제 문제 번호를 눌러 보내면 쌤이 번호별 인원을 봐요. 지우는 것은 없어요.
create table if not exists public.homework_requests (
  app_id uuid not null references public.applications(id) on delete cascade,
  cohort text not null,
  course text not null,
  day text not null,
  picks jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (app_id, course, day)
);
create index if not exists homework_requests_day_idx on public.homework_requests (cohort, day);
alter table public.homework_requests enable row level security;

insert into public.homework_posts (cohort, course, day, body) values
  ('2026-12', 'start', '2026-12-04', E'LC\n\n1. 15-17p 해석하기\n음원을 들으며 해석 (음원 듣자마자 해석될 정도!)\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n2. 22p\nPART 2 정답이 잘되는 단어 암기\n오답 소거법 숙지\n\nRC\n\n0. DAY 3 숙제 틀린문제 오답노트 작성\n(개념집 뒷편에 오답노트 있습니다-!)\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n1. 개념집 18p 복습\n인칭대명사 형태/자리 암기\n\n2. 문제집 11p\n1-18번만 풀기\n\n3. 문제집 38p\n10 11 13 14 16 18 19 20번만 풀기\n\n4. 단어일기 DAY 4\n(RC 교재 뒷편에 있습니다-!)\n모두 암기 후 테스트 보고 채점\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기')
on conflict (cohort, course, day) do nothing;

select course, day, length(body) as chars from public.homework_posts where cohort = '2026-12' and day >= '2026-12-03' order by day, course;
select key, (value is not null and value <> '') as has_link from public.settings where key like 'answer_url:2026-12:%';
