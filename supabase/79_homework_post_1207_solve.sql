-- 12/7(DAY 5) 문풀반 숙제 글 올리기 (이미 올린 글이 있으면 그대로 둬요). 지우는 것은 없어요.
-- Vella가 보낸 카페 글 그대로이고, '카페에 제출' 줄은 사이트 제출 문구로, 받아쓰기 방법 영상은 단톡방 안내로, '댓글에 번호 기입'은 답안 확인 안내로 바꿨어요.

insert into public.homework_posts (cohort, course, day, body) values
  ('2026-12', 'solve', '2026-12-07', E'LC\n\n1. 22p\nPART 2 정답이 잘 되는 단어 암기\n오답 소거법 숙지\n\n2. 23-24p\n의문사 답 단서 암기\n\n3. 31-32p 받아쓰기 완성하기\n받아쓰기 방법 영상은 단톡방에 올려 드릴게요!\n(음원 듣자마자 해석될 정도로 공부하기)\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\nRC\n\n1. 문제집 + 2회독\n틀린문제 오답노트 작성\n(LC 교재 뒷편에 오답노트 있습니다-!)\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n2. 문제집 TEST 25 풀고 스터디\n스터디 완료 후 답안은 아래 [답안 확인] 버튼에서 확인해요\n\n3. 해석집 DAY 1 완성\n\n4. 단어일기 DAY 5\n암기해오기')
on conflict (cohort, course, day) do nothing;

select course, day, length(body) as chars, left(body, 30) as head from public.homework_posts where cohort = '2026-12' and day = '2026-12-07' order by course;
