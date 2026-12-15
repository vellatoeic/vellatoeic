-- 12/15(DAY 10) 시작반 숙제 글 바꾸기: Vella가 화면을 잘못 보내서 SQL 102로 올린 글을 새로 보낸 글로 바꿔요. 글만 고치고 지우는 행은 없어요.

update public.homework_posts
set body = E'LC\n\n1. 54p\n스크립트 답 단서 체크\n(음원 들으며!)\n\n2. 55-56p 받아쓰기 완성하기\n(음원 듣자마자 해석될 정도로 공부하기)\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n3. PART 1-2\n부족한 부분 보충 공부☆\n(PART 2 받아쓰기 이면지 활용 보완하기)\n\n4. PART 3-4\n풀이 공식 복습☆\n\nRC\n\n0. DAY 9 숙제 틀린문제 오답노트 작성\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n1. 개념집 30-31p 복습\n''별표 표시'' 위주 암기\n''★ 동사, to 동사, 동사ing의 공통점'' +명사\n''전치사의 to vs to 동사 구분'' 3번 보기\n''to동사와 동명사의 자리를 구분'' 3번 보기\n\n2. 문제집 20p\n4, 6, 9, 10, 11, 12, 14, 15, 16번만 풀기\n\n3. 문제집 44p\n9번만 풀기\n\n4. 문제집 ~64p\n문제 풀기+본문 해석\n\n5. 개념집 50p\npart 6 풀이 공식 복습\n\n6. 문제집 ~52p\n문제 풀고 본문해석\n\n7. 단어일기 DAY 10\n모두 암기 후 테스트 보고 채점\n테스트를 다 본 뒤에 아래 [단어 테스트 답안 보기]를 눌러 채점해요\n▶ 채점한 테스트를 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n\n8. 부사 암기빵 암기★'
where cohort = '2026-12' and course = 'start' and day = '2026-12-15';

select replace(left(body, 60), E'\n', ' / ') as head, length(body) as chars from public.homework_posts where cohort = '2026-12' and course = 'start' and day = '2026-12-15';
select (select count(*) from public.homework_requests where cohort = '2026-12' and day = '2026-12-15') as solve_requests, (select count(*) from public.homework h join public.applications a on a.id = h.app_id where a.cohort = '2026-12' and h.day = '2026-12-15') as submitted;
