-- 12/22(DAY 14) 시작반 숙제 글 올리기 (이미 글이 있으면 그대로, 빈 글이면 채워요). 지우는 것은 없어요.
-- Vella가 보낸 카페 글 화면 그대로이고, '카페에 제출' 줄은 사이트 제출 문구로 바꿨어요. RC 번호는 차례대로 다시 매겼어요. LC 3번이 녹음 숙제(1번~4번 · 20초 이상). 2번 항목의 '[전치사-접속부사 답안]' 줄 → 답안 버튼(표는 DB에만).

insert into public.homework_posts (cohort, course, day, body) values
  ('2026-12', 'start', '2026-12-22', E'LC\n\n1. 64p 단어암기\n\n2. 72p\n1지문씩, 3번씩 반복\n(안 들리는 부분, 부분 반복 재생)\n\n3. 73p 스크립트 쉐도잉 녹음\n▶ 아래 [녹음 숙제] 칸에서 1번~4번으로 나눠 녹음해 제출하기 (녹음마다 20초 이상)\n\nRC\n\n0. 숙제 틀린문제 오답노트 작성\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n1. 문제집 29p\n28-29번 풀기\n\n2. 개념집 ~39p 암기 후\n단어일기 32p 전치사-접속부사 빈칸 채우고 채점\n아래 [전치사-접속부사 답안 보기]를 눌러 채점해요\n[전치사-접속부사 답안]\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n3. 개념집 40~43p 복습\n☆기초다지기 1, 2, 3\n☆과거, 현재, 미래와 함께 쓰는 부사 암기\n★AAIOUW 주어+현재동사, 주어+미래동사/please\n\n4. 문제집 30p\n1, 2, 4, 5, 6, 8, 11-23번만 풀기\n\n5. 문제집 47p\n6, 11, 15, 17, 18, 20, 22, 23, 28, 29번만 풀기\n\n6. 단어일기 DAY 14\n모두 암기 후 테스트 보고 채점\n테스트를 다 본 뒤에 아래 [단어 테스트 답안 보기]를 눌러 채점해요\n▶ 채점한 테스트를 사진 찍어 아래 [숙제 사진 올리기]로 제출하기')
on conflict (cohort, course, day) do update set body = excluded.body where btrim(public.homework_posts.body) = '';

select course, day, length(body) as chars, replace(left(body, 40), E'\n', ' / ') as head from public.homework_posts where cohort = '2026-12' and day = '2026-12-22' order by course;
select (select count(*) from public.voca_answers where course = 'start' and test_no = 14) as voca14;
