-- 12/21(DAY 13) 시작반 숙제 글 올리기 (이미 글이 있으면 그대로, 빈 글이면 채워요). 지우는 것은 없어요.
-- Vella가 보낸 카페 글 화면 그대로이고, '카페에 제출' 줄은 사이트 제출 문구로 바꿨어요. 시작반 글에는 답안 줄을 넣지 않아요(Vella 규칙 · [답안 확인] 버튼과 풀이 요청 칸이 자동). LC 3번이 녹음 숙제(1번~4번 · 20초 이상). RC 번호는 1이 두 번이라 차례대로 다시 매겼어요.

insert into public.homework_posts (cohort, course, day, body) values
  ('2026-12', 'start', '2026-12-21', E'LC\n\n1. 64-65p 필기한 단어 정리+암기\n\n2. 64p\n1지문씩, 3번씩 반복\n(안 들리는 부분, 부분 반복 재생)\n\n3. 65p 스크립트 쉐도잉 녹음\n▶ 아래 [녹음 숙제] 칸에서 1번~4번으로 나눠 녹음해 제출하기 (녹음마다 20초 이상)\n\nRC\n\n0. DAY 12 숙제 틀린문제 오답노트 작성\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n1. 개념집 36p 암기 후\n단어일기 33p 전치사 2 빈칸 채우기\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n2. 개념집 37-38p 복습\n접속사 위주 암기\n★ voca test 예정\n\n3. 문제집 27p\n5, 7, 9, 10-15, 17-18, 21-22번만 풀기\n\n4. 문제집 45p\n13, 14, 21, 26-29번만 풀기\n\n5. 문제집 ~66p\n문제 풀기+본문 해석\n\n6. 단어일기 DAY 13\n모두 암기 후 테스트 보고 채점\n테스트를 다 본 뒤에 아래 [단어 테스트 답안 보기]를 눌러 채점해요\n▶ 채점한 테스트를 사진 찍어 아래 [숙제 사진 올리기]로 제출하기')
on conflict (cohort, course, day) do update set body = excluded.body where btrim(public.homework_posts.body) = '';

select course, day, length(body) as chars, replace(left(body, 40), E'\n', ' / ') as head from public.homework_posts where cohort = '2026-12' and day = '2026-12-21' order by course;
