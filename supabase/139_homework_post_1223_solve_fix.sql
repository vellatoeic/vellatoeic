-- 12/23 문풀반 숙제 글 고치기: 해석집 DAY 10 → DAY 11, 문제집 ~74p '(3문)' → '(part 5-6 16분)'. 글만 바꿔요 · 지우는 것은 없어요.

update public.homework_posts set body = replace(replace(body, E'3. 해석집 DAY 10\n', E'3. 해석집 DAY 11\n'), E'4. 문제집 ~74p (3문)\n', E'4. 문제집 ~74p (part 5-6 16분)\n'), updated_at = now()
where cohort = '2026-12' and course = 'solve' and day = '2026-12-23' and (body like '%해석집 DAY 10%' or body like '%(3문)%');

select n, l from public.homework_posts p, regexp_split_to_table(p.body, E'\n') with ordinality as t(l, n) where cohort = '2026-12' and course = 'solve' and day = '2026-12-23' and (l like '%해석집%' or l like '%74p%' or l like '%스터디%') order by n;
