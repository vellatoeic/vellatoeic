-- 12/9(DAY 7) 문풀반 숙제 글 올리기 (이미 올린 글이 있으면 그대로 둬요). 지우는 것은 없어요.
-- Vella가 보낸 카페 글 그대로이고, '카페에 제출' 줄은 사이트 제출 문구로, '링크 클릭 후 채점'은 답안 확인 버튼 안내로 바꿨어요.

insert into public.homework_posts (cohort, course, day, body) values
  ('2026-12', 'solve', '2026-12-09', E'LC\n\n1. 38-39p 받아쓰기 완성하기\n(음원 듣자마자 해석될 정도로 공부하기)\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n2. 40p\n스크립트 답 단서 체크\n(음원 틀어두고!)\n\nRC\n\n1. 문제집\n틀린문제 오답노트 작성 + 2회독\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n2. 문제집 TEST 27 풀고 답 단서 기입! + 스터디\n답안은 아래 [답안 확인] 버튼에서 채점해요\n스터디 완료 후 [스터디 인증]에 올려요\n\n3. TEST ~26\n틀린문제+문제 풀이 스킬 총정리☆\n\n4. 해석집 DAY 3\n해석 완성하기\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n5. 단어일기 DAY 7\n암기해오기')
on conflict (cohort, course, day) do nothing;

select course, day, length(body) as chars, left(body, 30) as head from public.homework_posts where cohort = '2026-12' and day = '2026-12-09' order by course;
