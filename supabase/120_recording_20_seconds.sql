-- 녹음 숙제 최소 길이 30초 → 20초 (2026-12-17 Vella): 이미 올린 12월 숙제 글의 '녹음마다 30초 이상' 문구만 20초로 바꿔요. 지우는 것은 없어요.

update public.homework_posts set body = replace(body, '녹음마다 30초 이상', '녹음마다 20초 이상') where cohort = '2026-12' and body like '%녹음마다 30초 이상%';

select course, day, substring(body from '\(녹음마다[^)]*\)') as line from public.homework_posts where cohort = '2026-12' and body like '%녹음마다%' order by day, course;
