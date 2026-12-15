-- 12/15(DAY 10) 문풀반 숙제 글 바꾸기: Vella가 화면을 잘못 보내서 SQL 103으로 올린 글을 새로 보낸 글로 바꿔요. 글만 고치고 지우는 행은 없어요.
-- 해석집 항목은 사진 제출 없이 '+ 스터디'(Vella 규칙), 마지막 항목 번호는 화면의 '4.'(겹침)를 6으로.

update public.homework_posts
set body = E'LC\n\n1. 54p\n스크립트 답 단서 체크\n(음원 들으며!)\n\n2. 55-56p 받아쓰기 완성하기\n(음원 듣자마자 해석될 정도로 공부하기)\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n3. PART 1-2\n부족한 부분 보충 공부☆\n\n4. PART 3-4\n풀이 공식 복습☆\n\nRC\n\n1. 문제집\n틀린문제 오답노트 작성 + 2회독\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n2. 문제집 TEST 31\n문제 풀고 채점+스터디☆\n답안은 아래 [답안 확인] 버튼에서 채점해요\n답 단서 기입 후\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n스터디 완료 후 [스터디 인증]에 올려요\n\n3. 해석집 ~DAY 7\n해석 완성 및 점검 + 스터디☆\n\n4. 문제집 76p\n풀이공식 복습 후,\n\n5. 문제집 ~80p\n문제 풀기+본문 해석\n(답 단서 찾아 형광펜 표기 연습★)\n\n6. 단어일기 DAY 10\n암기해오기\n(단어테스트는 늘 만점에 도전!!)'
where cohort = '2026-12' and course = 'solve' and day = '2026-12-15';

select replace(left(body, 60), E'\n', ' / ') as head, length(body) as chars from public.homework_posts where cohort = '2026-12' and course = 'solve' and day = '2026-12-15';
