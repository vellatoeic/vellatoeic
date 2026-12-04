-- 12/4(DAY 4) 문풀반 숙제 글 올리기 (이미 올린 글이 있으면 그대로 둬요). Vella가 보낸 카페 글 그대로, '카페에 제출' 줄만 사이트 제출 문구로 바꿨고 줄 그어 지운 4번(해석집 DAY 1)은 뺐어요.
insert into public.homework_posts (cohort, course, day, body) values
  ('2026-12', 'solve', '2026-12-04', E'RC\n\n1. 문제집 숙제 + 2회독\n틀린문제 오답노트 작성\n(LC 교재 뒷편에 오답노트 있습니다-!)\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n2. 문제집 TEST 24 풀고 스터디\n홈페이지 스터디 방법 게시되어있습니다 (+ 수업 내 공지 확인!)\n카페 ''문풀반 스터디 인증'' 카테고리에 인증 필수!\n답안은 아래 [답안 확인] 버튼에서 확인해요\n\n3. TEST 21~23 3회독\n\n4. 단어일기 DAY 4\n암기해오기\n\nLC\n\n1. 15-17p 해석하기\n음원을 들으며 해석 (음원 듣자마자 해석될 정도!)\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n2. 22p\nPART 2 정답이 잘되는 단어 암기\n오답 소거법 숙지')
on conflict (cohort, course, day) do nothing;

select course, day, length(body) as chars from public.homework_posts where cohort = '2026-12' and day = '2026-12-04' order by course;
