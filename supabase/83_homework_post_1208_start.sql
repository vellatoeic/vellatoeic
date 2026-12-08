-- 12/8(DAY 6) 시작반 숙제 글 올리기 (이미 올린 글이 있으면 그대로 둬요). 지우는 것은 없어요.
-- Vella가 보낸 카페 글 그대로이고, '카페에 제출' 줄은 사이트 제출 문구로, 받아쓰기 방법 영상은 단톡방 안내로, '댓글에 번호 기입'은 번호 칩 안내로 바꿨어요.

insert into public.homework_posts (cohort, course, day, body) values
  ('2026-12', 'start', '2026-12-08', E'LC\n\n1. 25-28p\n일반 의문문에 따른 답 단서 숙지\n\n2. 34-35p 받아쓰기 완성하기\n받아쓰기 방법은 단톡방에 올린 영상을 확인해요!\n(음원 듣자마자 해석될 정도로 공부하기)\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n3. 29p\n음원 들으며 답 단서 체크\n듣자마자 해석될 정도로 복습☆\n\nRC\n\n0. DAY 5 숙제 틀린문제 오답노트 작성\n(개념집 뒷편에 오답노트 있습니다-!)\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n1. 개념집 20p 복습\n수량 형용사+명사 암기\n\n2. 개념집 22p 복습\n''나 좀 구분하기 어려운 형용사야'' 암기\n\n3. 문제집 13p\n5, 6, 17, 21, 23, 26, 27번만 풀기\n\n4. 문제집 40p\n4, 17, 19, 20, 23, 27, 29번만 풀기\n\n5. 개념집 52-53p\n형용사 암기빵 암기!\n\n6. 단어일기 DAY 6\n(RC 교재 뒷편에 있습니다-!)\n모두 암기 후 테스트 보고 채점\n테스트를 다 본 뒤에 아래 [단어 테스트 답안 보기]를 눌러 채점해요\n▶ 채점한 테스트를 사진 찍어 아래 [숙제 사진 올리기]로 제출하기')
on conflict (cohort, course, day) do nothing;

select course, day, length(body) as chars, left(body, 30) as head from public.homework_posts where cohort = '2026-12' and day >= '2026-12-07' order by day, course;
select test_no, count(*) as words from public.voca_answers where test_no in (5, 6) group by test_no order by test_no;
