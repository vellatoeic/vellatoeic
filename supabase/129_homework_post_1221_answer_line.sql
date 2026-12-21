-- 12/21 시작반 숙제 글의 '전치사 2 빈칸 채우고 채점' 항목 아래에 '[전치사 2 답안]' 줄 넣기 → 학생 숙제 칸에 [전치사 2 답안 보기] 버튼. 이미 있으면 그대로. 지우는 것은 없어요.

update public.homework_posts set body = replace(body, E'단어일기 33p 전치사 2 빈칸 채우고 채점\n', E'단어일기 33p 전치사 2 빈칸 채우고 채점\n아래 [전치사 2 답안 보기]를 눌러 채점해요\n[전치사 2 답안]\n'), updated_at = now()
where cohort = '2026-12' and course = 'start' and day = '2026-12-21' and body not like '%[전치사 2 답안]%';

select n, l from public.homework_posts p, regexp_split_to_table(p.body, E'\n') with ordinality as t(l, n) where cohort = '2026-12' and course = 'start' and day = '2026-12-21' and n between 17 and 22 order by n;
