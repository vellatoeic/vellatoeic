-- 12/15(DAY 10) 문풀반 숙제 글 올리기 (이미 글이 있으면 그대로, 빈 글이면 채워요). 지우는 것은 없어요.
-- Vella가 보낸 카페 글 화면 그대로이고, '카페에 제출' 줄은 사이트 제출 문구로, 스터디 인증·답안 링크는 [스터디 인증]·[답안 확인] 안내로 바꿨어요. 해석집 항목은 사진 제출 없이 '+ 스터디'(Vella 규칙).

insert into public.homework_posts (cohort, course, day, body) values
  ('2026-12', 'solve', '2026-12-15', E'LC\n\n1. 84p 해석하기\n음원을 들으며 해석(음원 듣자마자 해석될 정도!)\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n2. 93p level-up practice 2\n스크립트 답 단서 체크\n(음원 들으며!)\n\n3. 7-31번 받아쓰기 완성하기\n(별표 표시 3개 이상, 빨간펜 표기☆)\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n4. PART 1-2\n부족한 부분 보충 공부☆\n\n5. PART 3-4\n풀이 공식 숙지☆\n\nRC\n\n1. 문제집 숙제\n틀린문제 오답노트 작성 + 2회독\n\n2. 문제집 TEST 31\n문제 풀고 채점+스터디☆\n답안은 아래 [답안 확인] 버튼에서 채점해요\n답 단서 기입 후, 스터디 완료하면 [스터디 인증]에 올려요\n\n3. 해석집 ~DAY 6\n해석 완성 및 점검 + 스터디\n\n4. 문제집 77p\n풀이공식 복습 후,\n\n5. 문제집 ~81p\n문제 풀기+본문 해석(스터디)\n(답 단서 찾아 형광펜 표기 연습★)\n\n6. 단어일기 DAY 10\n암기해오기\n(단어테스트는 늘 만점에 도전!!)')
on conflict (cohort, course, day) do update set body = excluded.body where btrim(public.homework_posts.body) = '';

select course, day, length(body) as chars, left(body, 24) as head from public.homework_posts where cohort = '2026-12' and day = '2026-12-15' order by course;
