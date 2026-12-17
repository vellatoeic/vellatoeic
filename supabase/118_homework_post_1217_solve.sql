-- 12/17(DAY 12) 문풀반 숙제 글 올리기 (이미 글이 있으면 그대로, 빈 글이면 채워요). 지우는 것은 없어요.
-- Vella가 보낸 카페 글 화면 그대로이고, '카페에 제출' 줄은 사이트 제출 문구로, 답안 링크·스터디는 [답안 확인]·[스터디 인증] 안내로 바꿨어요. 해석집 항목은 사진 제출 없이 '+ 스터디'(Vella 규칙). LC 3번이 녹음 숙제(1번~4번으로 나눠 · 녹음마다 30초 이상).

insert into public.homework_posts (cohort, course, day, body) values
  ('2026-12', 'solve', '2026-12-17', E'LC\n\n1. 62-63p 필기한 단어 정리+암기\n\n2. 62p\n1지문씩, 3번씩 반복\n(안 들리는 부분, 부분 반복 재생)\n\n3. 63p 스크립트 쉐도잉 녹음\n▶ 아래 [녹음 숙제] 칸에서 1번~4번으로 나눠 녹음해 제출하기 (녹음마다 30초 이상)\n\nRC\n\n1. 문제집\n틀린문제 오답노트 작성\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n2. 문제집 ~TEST 33\n문제 풀고 채점+스터디☆/3회독 필수!\n답안은 아래 [답안 확인] 버튼에서 채점해요\n답 단서 기입 후\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n스터디 완료 후 [스터디 인증]에 올려요\n\n3. 해석집 ~DAY 9\n해석 완성 및 스터디\n\n4. 문제집 66p\n풀이공식 복습\n\n5. 문제집 67-68p\n문제 풀기, 본문 해석\n\n6. 문제집 ~83p\n문제 풀기+본문 해석\n(답 단서 찾아 형광펜 표기 연습★)\n\n7. 단어일기 DAY 12\n암기해오기\n(단어테스트는 늘 만점에 도전!!)')
on conflict (cohort, course, day) do update set body = excluded.body where btrim(public.homework_posts.body) = '';

select course, day, length(body) as chars, replace(left(body, 40), E'\n', ' / ') as head from public.homework_posts where cohort = '2026-12' and day = '2026-12-17' order by course;
