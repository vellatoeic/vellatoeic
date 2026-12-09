-- 12/9 문풀반 숙제 글의 해석집 항목을 고쳐요: 사진 제출 안내 줄을 빼고 '해석 완성하기 + 스터디'로. 글 한 개만 바뀌어요.

update public.homework_posts
set body = replace(body, E'4. 해석집 DAY 3\n해석 완성하기\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기', E'4. 해석집 DAY 3\n해석 완성하기 + 스터디')
where cohort = '2026-12' and course = 'solve' and day = '2026-12-09';

select substring(body from position('4. 해석집' in body)) as tail from public.homework_posts where cohort = '2026-12' and course = 'solve' and day = '2026-12-09';
