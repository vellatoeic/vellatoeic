-- 12/4 문풀반 숙제 글 고치기 (2026-12-04 Vella): 순서를 1 문제집 숙제+2회독 → 2 TEST 21~23 3회독 → 3 TEST 24 풀고 스터디 → 4 단어일기로, TEST 24 아래 설명은 답안 안내 한 줄만. 글자만 바꾸는 UPDATE예요.
update public.homework_posts
set body = E'RC\n\n1. 문제집 숙제 + 2회독\n틀린문제 오답노트 작성\n(LC 교재 뒷편에 오답노트 있습니다-!)\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n2. TEST 21~23 3회독\n\n3. 문제집 TEST 24 풀고 스터디\n답안은 아래 [답안 확인] 버튼에서 확인해요\n\n4. 단어일기 DAY 4\n암기해오기\n\nLC\n\n1. 15-17p 해석하기\n음원을 들으며 해석 (음원 듣자마자 해석될 정도!)\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n2. 22p\nPART 2 정답이 잘되는 단어 암기\n오답 소거법 숙지', updated_at = now()
where cohort = '2026-12' and course = 'solve' and day = '2026-12-04';

select course, day, length(body) as chars, (body like E'%2. TEST 21~23 3회독%3. 문제집 TEST 24%4. 단어일기%') as order_ok, (body like '%카페%') as has_cafe from public.homework_posts where cohort = '2026-12' and day = '2026-12-04' order by course;
