-- 12/14(DAY 9) 시작반 숙제 글 올리기 (이미 올린 글이 있으면 그대로 둬요). 지우는 것은 없어요.
-- Vella가 보낸 카페 글 그대로이고, '카페에 제출' 줄은 사이트 제출 문구로 바꿨어요. '댓글에 번호 기입'·블로그 링크 줄은 뺐어요(사이트의 풀이 요청 번호 칩·[답안 확인] 버튼이 대신해요). 'LC 공부비율 70% 이상'은 화면에 자동으로 붙어요.

insert into public.homework_posts (cohort, course, day, body) values
  ('2026-12', 'start', '2026-12-14', E'LC\n\n1. 51p\n스크립트 답 단서 체크\n\n2. 52~53p 받아쓰기 완성하기\n(음원 듣자마자 해석될 정도로 공부하기)\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\nRC\n\n0. 능수동태 프린트물/DAY 8 숙제 틀린문제 오답노트 작성\n(개념집 뒷편에 오답노트 있습니다-!)\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n1. 개념집 28~29p 복습\n''별표 표시'' 위주 암기\n\n3. 문제집 18p\n3, 5, 7, 10, 11, 18번만 풀기\n\n4. 문제집 40p\n1, 3, 6, 10, 11, 28번만 풀기\n\n5. 문제집 ~63p\n문제 풀기+본문 해석\n\n6. 단어일기 DAY 9\n(RC 교재 뒷편에 있습니다-!)\n모두 암기 후 테스트 보고 채점\n테스트를 다 본 뒤에 아래 [단어 테스트 답안 보기]를 눌러 채점해요\n▶ 채점한 테스트를 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n7. 부사 암기빵 암기')
on conflict (cohort, course, day) do nothing;

select course, day, length(body) as chars, left(body, 30) as head from public.homework_posts where cohort = '2026-12' and day = '2026-12-14' order by course;
select test_no, count(*) as rows from public.voca_answers where test_no = 9 group by test_no;
