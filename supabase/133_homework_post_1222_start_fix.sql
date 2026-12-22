-- 12/22(DAY 14) 시작반 숙제 글을 Vella가 다시 보낸 화면으로 바꾸기 (먼저 올린 글은 다른 화면이었어요). 글만 바꿔요 · 지우는 것은 없어요.
-- 바뀐 곳: LC 66-67p · 66p · 67p / RC 0번 'DAY 13 숙제' / '문제집 29p' 항목 없음 / 단어일기 34p / 개념집 40-42p / 문제집 30p 11-21번.

select length(body) as before_chars, to_char(updated_at + interval '9 hours','MM-DD HH24:MI') as before_saved from public.homework_posts where cohort = '2026-12' and course = 'start' and day = '2026-12-22';

update public.homework_posts set body = E'LC\n\n1. 66-67p\n필기한 단어 정리+암기\n\n2. 66p\n1지문씩, 3번씩 반복\n(안 들리는 부분, 부분 반복 재생)\n\n3. 67p 스크립트 쉐도잉 녹음\n▶ 아래 [녹음 숙제] 칸에서 1번~4번으로 나눠 녹음해 제출하기 (녹음마다 20초 이상)\n\nRC\n\n0. DAY 13 숙제 틀린문제 오답노트 작성\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n1. 개념집 ~39p 암기 후\n단어일기 34p 전치사-접속부사 빈칸 채우고 채점\n아래 [전치사-접속부사 답안 보기]를 눌러 채점해요\n[전치사-접속부사 답안]\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n2. 개념집 40-42p 복습\n☆기초다지기 1, 2, 3\n☆과거, 현재, 미래와 함께 쓰는 부사 암기\n★AAIOUW 주어+현재동사, 주어+미래동사/please\n\n3. 문제집 30p\n1, 2, 4, 5, 6, 8, 11-21번만 풀기\n\n4. 문제집 47p\n6, 11, 15, 17, 18, 20, 22, 23, 28, 29번만 풀기\n\n5. 단어일기 DAY 14\n모두 암기 후 테스트 보고 채점\n테스트를 다 본 뒤에 아래 [단어 테스트 답안 보기]를 눌러 채점해요\n▶ 채점한 테스트를 사진 찍어 아래 [숙제 사진 올리기]로 제출하기', updated_at = now()
where cohort = '2026-12' and course = 'start' and day = '2026-12-22';

select course, length(body) as chars, replace(left(body, 60), E'\n', ' / ') as head from public.homework_posts where cohort = '2026-12' and day = '2026-12-22' order by course;
select count(*) as requests_sent, count(*) filter (where picks ? '문제집 29p') as with_29p from public.homework_requests where course = 'start' and day = '2026-12-22';
