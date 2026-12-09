-- 12/9(DAY 7) 시작반 숙제 글 올리기 (이미 올린 글이 있으면 그대로 둬요). 지우는 것은 없어요.
-- Vella가 보낸 카페 글 그대로이고, '카페에 제출' 줄은 사이트 제출 문구로 바꿨어요. Vella 요청: RC 4번(개념집 51p)은 '해당 페이지 숙지 해오기', 5번(문제집 62p)은 빼고 번호를 당겼어요.

insert into public.homework_posts (cohort, course, day, body) values
  ('2026-12', 'start', '2026-12-09', E'LC\n\n1. 38-39p 받아쓰기 완성하기\n(음원 듣자마자 해석될 정도로 공부하기)\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n2. 40p\n스크립트 답 단서 체크\n(음원 틀어두고!)\n\nRC\n\n0. DAY 6 숙제 틀린문제 오답노트 작성\n(개념집 뒷편에 오답노트 있습니다-!)\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n1. 개념집 24p 복습\n+) be ed + 전/접/쉼/마/to/부 암기!\n\n2. 문제집 16p\n3-6, 9번만 풀기\n\n3. 문제집 41p\n18, 32, 36, 38, 39번만 풀기\n\n4. 개념집 51p\n해당 페이지 숙지 해오기\n\n5. 형용사 암기빵 재암기!!★\n\n6. 단어일기 DAY 7\n(RC 교재 뒷편에 있습니다-!)\n모두 암기 후 테스트 보고 채점\n테스트를 다 본 뒤에 아래 [단어 테스트 답안 보기]를 눌러 채점해요\n▶ 채점한 테스트를 사진 찍어 아래 [숙제 사진 올리기]로 제출하기')
on conflict (cohort, course, day) do nothing;

select course, day, length(body) as chars, left(body, 30) as head from public.homework_posts where cohort = '2026-12' and day = '2026-12-09' order by course;
select test_no, count(*) as words from public.voca_answers where test_no = 7 group by test_no;
