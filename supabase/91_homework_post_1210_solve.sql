-- 12/10(DAY 8) 문풀반 숙제 글 올리기 (이미 올린 글이 있으면 그대로 둬요) + 시작반 글에서 능수동태 답안 4줄 빼기(Vella 요청). 글을 고치는 것뿐이고 지우는 행은 없어요.
-- Vella가 보낸 카페 글 그대로이고, '카페에 제출' 줄은 사이트 제출 문구로, 답안 블로그 링크는 [답안 확인] 버튼 안내로 바꿨어요.

insert into public.homework_posts (cohort, course, day, body) values
  ('2026-12', 'solve', '2026-12-10', E'LC\n\n1. 45~46p 받아쓰기 완성하기\n(음원 듣자마자 해석될 정도로 공부하기)\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n2. 47p\n스크립트 답 단서 체크\n\n3. 48~49p 받아쓰기 완성하기\n(음원 듣자마자 해석될 정도로 공부하기)\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\nRC\n\n1. 문제집 TEST 27\n틀린문제 오답노트 작성\n+30번까지 재풀이\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n2. 문제집 TEST 28-29\n문제 풀고 채점+스터디☆\n답안은 아래 [답안 확인] 버튼에서 채점해요\n스터디 완료 후 [스터디 인증]에 올려요\n\n3. 해석집 ~DAY 4\n해석 완성하기\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n4. 문제집 76p\n풀이공식 복습 후, 77p 다시 풀어보고 본문해석!\n\n5. 문제집 ~79p\n문제 풀기+본문 해석\n(답 단서 찾아 형광펜 표기 연습★)\n\n6. 단어일기 DAY 8\n암기해오기')
on conflict (cohort, course, day) do nothing;

update public.homework_posts
set body = replace(body, E'\n답안 101~105 : D C D B D\n답안 106~110 : B A A C D\n답안 111~115 : A D A D C\n답안 116~120 : A D B C A', '')
where cohort = '2026-12' and course = 'start' and day = '2026-12-10';

select course, day, length(body) as chars, left(body, 30) as head from public.homework_posts where cohort = '2026-12' and day = '2026-12-10' order by course;
select substring(body from position('5. 능수동태' in body) for 70) as start_item5 from public.homework_posts where cohort = '2026-12' and course = 'start' and day = '2026-12-10';
