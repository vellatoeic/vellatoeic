-- 12/14 문풀반 숙제 글 고치기(Vella 요청): 해석집 항목은 사진 제출 문구를 빼고 '+ 스터디'. 글만 고치고 지우는 행은 없어요.

update public.homework_posts
set body = replace(body, E'4. 해석집 DAY 5\n문장 분석+해석 완성하기\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기', E'4. 해석집 DAY 5\n문장 분석+해석 완성하기 + 스터디')
where cohort = '2026-12' and course = 'solve' and day = '2026-12-14';

select replace(substring(body from position('4. 해석집' in body) for 55), E'\n', ' / ') as solve_item4 from public.homework_posts where cohort = '2026-12' and course = 'solve' and day = '2026-12-14';
