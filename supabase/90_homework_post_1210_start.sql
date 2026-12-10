-- 12/10(DAY 8) 시작반 숙제 글 올리기 (이미 올린 글이 있으면 그대로 둬요). 지우는 것은 없어요.
-- Vella가 보낸 카페 글 그대로이고, '카페에 제출' 줄은 사이트 제출 문구로 바꿨어요. 능수동태 추가 자료는 단톡방에서 받는다고 적었어요(Vella). 'LC 공부비율 70% 이상'은 화면에 자동으로 붙어요.

insert into public.homework_posts (cohort, course, day, body) values
  ('2026-12', 'start', '2026-12-10', E'LC\n\n1. 45~46p 받아쓰기 완성하기\n(음원 듣자마자 해석될 정도로 공부하기)\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n2. 47p\n스크립트 답 단서 체크\n\n3. 48~49p 받아쓰기 완성하기\n(음원 듣자마자 해석될 정도로 공부하기)\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\nRC\n\n0. DAY 7 숙제 틀린문제 오답노트 작성\n(개념집 뒷편에 오답노트 있습니다-!)\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n1. 개념집 25p 복습\n+) 동사 찾는 Magic/★수능시 암기!\n\n2. 개념집 25-26p 복습\n자동사 ''표시한 단어'' 위주 암기\n''접속사+ing(+명사)'' 암기/★BB,WW+ing+명사\n\n3. 문제집 17p\n12, 18, 19번만 풀기\n\n4. 문제집 42p\n21, 24, 37, 40번만 풀기\n\n5. 능수동태 추가 자료 다운 후 풀기\n자료는 단톡방에 올라와요\n(★채점 후 수업시간 가져오세요!!)\n답안 101~105 : D C D B D\n답안 106~110 : B A A C D\n답안 111~115 : A D A D C\n답안 116~120 : A D B C A\n\n6. 개념집 51p\n복습 후, 61p 다시 풀어보기\n\n7. 문제집 62p\n문제 풀기+본문 해석\n\n8. 단어일기 DAY 8\n(RC 교재 뒷편에 있습니다-!)\n모두 암기 후 테스트 보고 채점\n테스트를 다 본 뒤에 아래 [단어 테스트 답안 보기]를 눌러 채점해요\n▶ 채점한 테스트를 사진 찍어 아래 [숙제 사진 올리기]로 제출하기')
on conflict (cohort, course, day) do nothing;

select course, day, length(body) as chars, left(body, 30) as head from public.homework_posts where cohort = '2026-12' and day = '2026-12-10' order by course;
select test_no, count(*) as words from public.voca_answers where test_no = 8 group by test_no;
