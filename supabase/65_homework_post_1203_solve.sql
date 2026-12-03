-- 12/3(DAY 3) 문풀반 숙제 글 올리기 (이미 있으면 그대로) + 시작반 12/3 글에서 LC 13p '사진 제출' 줄 빼기 (Vella: 13p 해석은 사진 제출 없음)
-- Vella가 보낸 카페 글 그대로이고, '카페에 제출' 줄만 사이트 제출 문구로 바꿨어요. 지우는 표·행은 없어요.

begin;

insert into public.homework_posts (cohort, course, day, body) values
  ('2026-12', 'solve', '2026-12-03', E'RC\n\n1. 문제집 ~TEST 22\n틀린문제 오답노트 작성 + 2회독\n(LC 교재 뒷편에 오답노트 있습니다-!)\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n2. 문제집 TEST 23 풀기\n답안은 아래 [답안 확인] 버튼에서 확인 후 채점+스터디\n\n3. 단어일기 DAY 3 암기해오기\n\nLC\n\n1. 12p 핵심어휘\n''동사 위주'' 암기\n\n2. 13p 해석하기\n음원을 들으며 해석 (음원 듣자마자 해석될 정도!)\n\n3. 15p 해석하기\n음원을 들으며 해석 (음원 듣자마자 해석될 정도!)\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기')
on conflict (cohort, course, day) do nothing;

update public.homework_posts
set body = replace(body, E'2. 13p 해석하기\n음원을 들으며 해석 (음원 듣자마자 해석될 정도!)\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기', E'2. 13p 해석하기\n음원을 들으며 해석 (음원 듣자마자 해석될 정도!)')
where cohort = '2026-12' and course = 'start' and day = '2026-12-03'
  and body like E'%2. 13p 해석하기\n음원을 들으며 해석 (음원 듣자마자 해석될 정도!)\n▶ 사진 찍어%';

commit;

select course, day, length(body) as chars, jsonb_array_length(photos) as post_photos, (body like '%13p 해석하기%▶%15p%') as p13_has_submit from public.homework_posts where cohort = '2026-12' and day = '2026-12-03' order by course;
select key, (value is not null and value <> '') as has_link from public.settings where key like 'answer_url:2026-12:%';
