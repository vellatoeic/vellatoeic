-- 12/3(DAY 3) 시작반 숙제 글 올리기 (이미 올린 글이 있으면 그대로 둬요). 단어 테스트 답안 사진은 쌤이 [사진 붙이기]로 붙이면 '답안 보기' 버튼 안에 접혀서 보여요.
-- Vella가 보낸 카페 글 그대로이고, '카페에 제출' 줄만 사이트 제출 문구로 바꿨어요. 지우는 것은 없어요.

begin;

insert into public.homework_posts (cohort, course, day, body) values
  ('2026-12', 'start', '2026-12-03', E'LC\n\n1. 12p 핵심어휘\n''동사 위주'' 암기\n\n2. 13p 해석하기\n음원을 들으며 해석 (음원 듣자마자 해석될 정도!)\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n3. 15p 해석하기\n음원을 들으며 해석 (음원 듣자마자 해석될 정도!)\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\nRC\n\n0. DAY 2 숙제 틀린문제 오답노트 작성\n(본 교재 뒷편에 오답노트 있습니다-!)\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n1. 개념집 13-15p 복습\n14p 토익이 좋아하는 사람명사\n=> er/or/ant/ee/ist\n=> 반드시 관사와 함께\n14p 고득점 사람명사, 고득점 명사(명사처럼 생기지 않은 명사) 암기\n13p 불가산명사, ing 명사 암기\n15p 복합명사 쉽게 찾기 암기\n\n2. 문제집 38p\nACTUAL TEST 1\n1, 3, 4, 5, 6, 7, 8, 9번만 풀기\n\n3. 문제집 8p\n명사 실전문제\n1, 4, 19, 20, 24, 25, 26, 27번만 풀기\n\n4. 단어일기 DAY 3\n(본 교재 뒷편에 있습니다-!)\n모두 암기 후 22p 테스트 보고 채점\n테스트를 다 본 뒤에 아래 [단어 테스트 답안 보기]를 눌러 채점해요\n▶ 채점한 테스트를 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n[단어 테스트 답안]')
on conflict (cohort, course, day) do nothing;

commit;

select course, day, length(body) as chars, jsonb_array_length(photos) as post_photos from public.homework_posts where cohort = '2026-12' order by day, course;
