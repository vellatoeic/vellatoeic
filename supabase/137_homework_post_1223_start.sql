-- 12/23(DAY 15) 시작반 숙제 글 올리기 (이미 글이 있으면 그대로, 빈 글이면 채워요). 지우는 것은 없어요.
-- Vella가 보낸 카페 글 화면 그대로이고, '카페에 제출' 줄은 사이트 제출 문구로 바꿨어요. 시작반 글에는 RC 답안 링크·댓글 안내를 넣지 않아요([답안 확인] 버튼과 풀이 요청 칸이 자동). LC 3번이 녹음 숙제(1번~4번 · 20초 이상).

insert into public.homework_posts (cohort, course, day, body) values
  ('2026-12', 'start', '2026-12-23', E'LC\n\n1. 68-69p\n필기한 단어 정리+암기\n\n2. 68p\n1지문씩, 3번씩 반복\n(안 들리는 부분, 부분 반복 재생)\n\n3. 69p 스크립트 쉐도잉 녹음\n▶ 아래 [녹음 숙제] 칸에서 1번~4번으로 나눠 녹음해 제출하기 (녹음마다 20초 이상)\n\nRC\n\n0. DAY 14 숙제 틀린문제 오답노트 작성\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n1. 개념집 44p\n도표+풀이요령 암기\n\n2. 문제집 33p\n1-11번만 풀기\n\n3. 문제집 47p\n4, 5, 7-10, 13, 24, 26번만 풀기\n\n4. 개념집\npart 6 풀이 공식 복습\n\n5. 문제집 ~55p\n문제 풀고 본문해석\n\n6. 문제집 ~68p\n문제 풀기\n\n7. 단어일기 DAY 15\n모두 암기 후 테스트 보고 채점\n테스트를 다 본 뒤에 아래 [단어 테스트 답안 보기]를 눌러 채점해요\n▶ 채점한 테스트를 사진 찍어 아래 [숙제 사진 올리기]로 제출하기')
on conflict (cohort, course, day) do update set body = excluded.body where btrim(public.homework_posts.body) = '';

select course, day, length(body) as chars, to_char(updated_at + interval '9 hours','MM-DD HH24:MI') as saved, replace(left(body, 60), E'\n', ' / ') as head from public.homework_posts where cohort = '2026-12' and day = '2026-12-23' order by course;
select (select count(*) from public.voca_answers where course = 'start' and test_no = 15) as voca15, (select count(*) from public.voca_answers where course = 'start' and test_no = 14) as voca14;
