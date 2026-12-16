-- 12/16 숙제 글(시작반·문풀반)의 녹음 안내 줄을 '1번~4번으로 나눠 · 녹음마다 30초 이상'으로 고쳐요 (2026-12-16 Vella: 녹음은 총 4개 · 나눠서 제출). 그 한 줄만 바꾸고 지우는 행은 없어요.
update public.homework_posts
set body = replace(body, '▶ 아래 [녹음 숙제] 칸에서 바로 녹음해 제출하기 (3분 이상)', '▶ 아래 [녹음 숙제] 칸에서 1번~4번으로 나눠 녹음해 제출하기 (녹음마다 30초 이상)')
where cohort = '2026-12' and day = '2026-12-16' and body like '%바로 녹음해 제출하기 (3분 이상)%';
select course, position('1번~4번으로 나눠' in body) > 0 as fixed from public.homework_posts where cohort = '2026-12' and day = '2026-12-16' order by course;
