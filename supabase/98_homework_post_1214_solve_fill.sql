-- 12/14(DAY 9) 문풀반 숙제 글 채우기: 관리 화면에서 시작반 글을 저장할 때 문풀반 칸이 빈 글로 함께 저장돼 SQL 97이 건너뛰었어요. 빈 글일 때만 채워요(이미 글이 있으면 그대로). 지우는 것은 없어요.

update public.homework_posts
set body = E'LC\n\n1. 51p\n스크립트 답 단서 체크\n\n2. 52~53p 받아쓰기 완성하기\n(음원 듣자마자 해석될 정도로 공부하기)\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\nRC\n\n1. 문제집 TEST 28\n틀린문제 오답노트 작성\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n2. ~TEST 28 색상펜 3회독\n\n3. 문제집 TEST 29~30\n문제 풀고 채점+스터디☆\n(TEST 29: 틀린 문제 위주 스터디/TEST 30: 전체)\n답안은 아래 [답안 확인] 버튼에서 채점해요\n스터디 완료 후 [스터디 인증]에 올려요\n\n4. 해석집 DAY 5\n문장 분석+해석 완성하기\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n5. 단어일기 DAY 9\n암기해오기\n(단어테스트는 늘 만점에 도전!!)'
where cohort = '2026-12' and course = 'solve' and day = '2026-12-14' and btrim(body) = '';

select course, day, length(body) as chars, left(body, 30) as head from public.homework_posts where cohort = '2026-12' and day = '2026-12-14' order by course;
