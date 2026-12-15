-- 12/15(DAY 10) 시작반 숙제 글 올리기 (이미 글이 있으면 그대로, 빈 글이면 채워요). 지우는 것은 없어요.
-- Vella가 보낸 카페 글 화면 그대로이고, '카페에 제출' 줄은 사이트 제출 문구로, '댓글에 번호 기입'·블로그 링크는 풀이 요청 칩·[답안 확인] 버튼이 대신해서 뺐어요. 'LC 공부비율 70% 이상'은 화면에 자동으로 붙어요.

insert into public.homework_posts (cohort, course, day, body) values
  ('2026-12', 'start', '2026-12-15', E'LC\n\n1. 84p 해석하기\n음원을 들으며 해석(음원 듣자마자 해석될 정도!)\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n2. 93p level-up practice 2\n스크립트 답 단서 체크\n(음원 들으며!)\n\n3. 7-31번 받아쓰기 완성하기\n(별표 표시 3개 이상, 빨간펜 표기☆)\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n4. PART 1-2\n부족한 부분 보충 공부☆\n\n5. PART 3-4\n풀이 공식 숙지☆\n\nRC\n\n0. 숙제 틀린문제 오답노트 작성\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n1. 개념집 31p 복습\n''별표 표시'' 위주 암기\n''★ 동사, to 동사, 동사ing의 공통점'' +명사\n''전치사의 to vs to 동사 구분'' 3번 보기\n''to동사와 동명사의 자리를 구분'' 3번 보기\n\n2. 문제집 20p\n4, 6, 9, 10, 11, 12, 14, 15, 16번만 풀기\n\n3. 문제집 44p\n9번만 풀기\n\n4. 개념집 51p\n복습 후, 61p 다시 풀어보기\n\n5. 문제집 62p\n문제 풀기+본문 해석\n\n6. 단어일기 DAY 10\n모두 암기 후 테스트 보고 채점\n테스트를 다 본 뒤에 아래 [단어 테스트 답안 보기]를 눌러 채점해요\n▶ 채점한 테스트를 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n7. 부사 암기빵 암기★')
on conflict (cohort, course, day) do update set body = excluded.body where btrim(public.homework_posts.body) = '';

select course, day, length(body) as chars, left(body, 24) as head from public.homework_posts where cohort = '2026-12' and day = '2026-12-15' order by course;
select test_no from public.voca_answers where test_no = 10 limit 1;
