-- 12/22(DAY 14) 문풀반 숙제 글 올리기 (이미 글이 있으면 그대로, 빈 글이면 채워요). 지우는 것은 없어요.
-- Vella가 보낸 카페 글 화면 그대로이고, '카페에 제출' 줄은 사이트 제출 문구로, 답안 링크·스터디는 [답안 확인]·[스터디 인증] 안내로 바꿨어요. LC 3번이 녹음 숙제(1번~4번으로 나눠 · 녹음마다 20초 이상). 이날은 해석집 항목이 없어요.

insert into public.homework_posts (cohort, course, day, body) values
  ('2026-12', 'solve', '2026-12-22', E'LC\n\n1. 66-67p\n필기한 단어 정리+암기\n\n2. 66p\n1지문씩, 3번씩 반복\n(안 들리는 부분, 부분 반복 재생)\n\n3. 67p 스크립트 쉐도잉 녹음\n▶ 아래 [녹음 숙제] 칸에서 1번~4번으로 나눠 녹음해 제출하기 (녹음마다 20초 이상)\n\nRC\n\n1. 문제집\n틀린문제 오답노트 작성\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n2. 문제집 TEST 35\n문제 풀고 채점+스터디★\n답안은 아래 [답안 확인] 버튼에서 채점해요\n스터디 완료 후 [스터디 인증]에 올려요\n\n3. 문제집 71-72p\n문제 풀기+본문 해석\n\n4. 문제집 ~87p\n문제 풀기+본문 해석\n(답 단서 찾아 형광펜 표기 연습★)\n\n5. 단어일기 DAY 14\n암기해오기')
on conflict (cohort, course, day) do update set body = excluded.body where btrim(public.homework_posts.body) = '';

select course, day, length(body) as chars, replace(left(body, 60), E'\n', ' / ') as head from public.homework_posts where cohort = '2026-12' and day = '2026-12-22' order by course;
