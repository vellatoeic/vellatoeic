-- 12/10 숙제 글 두 곳 고치기(Vella 요청): 문풀반 해석집 항목은 사진 제출 문구를 빼고 '+ 스터디', 시작반 능수동태 항목에 '101-120번 풀기' 줄을 넣어 풀이 요청 번호 칩이 나오게. 글만 고치고 지우는 행은 없어요.

update public.homework_posts
set body = replace(body, E'3. 해석집 ~DAY 4\n해석 완성하기\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기', E'3. 해석집 ~DAY 4\n해석 완성하기 + 스터디')
where cohort = '2026-12' and course = 'solve' and day = '2026-12-10';

update public.homework_posts
set body = replace(body, E'5. 능수동태 추가 자료 다운 후 풀기\n자료는 단톡방에 올라와요', E'5. 능수동태 추가 자료 다운 후 풀기\n자료는 단톡방에 올라와요\n101-120번 풀기')
where cohort = '2026-12' and course = 'start' and day = '2026-12-10' and body not like '%101-120번 풀기%';

select substring(body from position('3. 해석집' in body) for 40) as solve_item3 from public.homework_posts where cohort = '2026-12' and course = 'solve' and day = '2026-12-10';
select substring(body from position('5. 능수동태' in body) for 80) as start_item5 from public.homework_posts where cohort = '2026-12' and course = 'start' and day = '2026-12-10';
