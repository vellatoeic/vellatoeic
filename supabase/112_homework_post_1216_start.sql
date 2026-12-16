-- 12/16(DAY 11) 시작반 숙제 글 올리기 (이미 글이 있으면 그대로, 빈 글이면 채워요). 지우는 것은 없어요.
-- Vella가 보낸 카페 글 화면 그대로이고, '카페에 제출' 줄은 사이트 제출 문구로 바꿨어요. LC 4번이 첫 녹음 숙제(SQL 111 녹음 칸) — 화면의 LC 번호 겹침(2가 두 번)은 1~4로.

insert into public.homework_posts (cohort, course, day, body) values
  ('2026-12', 'start', '2026-12-16', E'LC\n\n1. 60-61p 필기한 단어 정리+암기\n\n2. 60p\n1지문씩, 3번씩 반복\n(안 들리는 부분, 부분 반복 재생)\n\n3. 61p 답 단서 형광펜 표기\n1지문씩, 3번씩 반복\n(안 들리는 부분, 부분 반복 재생)\n\n4. 61p 31번-36번 1지문씩\n스크립트 쉐도잉 녹음\n▶ 아래 [녹음 숙제] 칸에서 바로 녹음해 제출하기 (3분 이상)\n\nRC\n\n0. DAY 10 숙제 틀린문제 오답노트 작성\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n1. 개념집 ~32p 복습\n''별표 표시'' 위주 암기\n''★ 완전한 문장'' +빈칸 정답\n\n2. 문제집 22p\n22, 25, 26번만 풀기\n\n3. 문제집 42p\n22, 31, 33, 34번만 풀기\n\n4. 문제집 ~65p\n문제 풀기+본문 해석\n\n5. 단어일기 DAY 11\n모두 암기 후 테스트 보고 채점\n테스트를 다 본 뒤에 아래 [단어 테스트 답안 보기]를 눌러 채점해요\n▶ 채점한 테스트를 사진 찍어 아래 [숙제 사진 올리기]로 제출하기')
on conflict (cohort, course, day) do update set body = excluded.body where btrim(public.homework_posts.body) = '';

select course, day, length(body) as chars, replace(left(body, 40), E'\n', ' / ') as head from public.homework_posts where cohort = '2026-12' and day = '2026-12-16' order by course;
select (select count(*) from public.voca_answers where test_no = 11) as voca11, (select count(*) from public.homework h join public.applications a on a.id = h.app_id where a.cohort = '2026-12' and h.day = '2026-12-16') as submitted_today;
