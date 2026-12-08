-- 12/8 시작반 숙제 글의 받아쓰기 안내 한 줄을 '받아쓰기 방법: 단톡방 공지 영상 필수 시청!'으로 바꿔요. 지우는 것은 없어요.

update public.homework_posts
set body = replace(body, '받아쓰기 방법은 단톡방에 올린 영상을 확인해요!', '받아쓰기 방법: 단톡방 공지 영상 필수 시청!')
where cohort = '2026-12' and course = 'start' and day = '2026-12-08';

select day, course, (body like '%받아쓰기 방법: 단톡방 공지 영상 필수 시청!%') as changed from public.homework_posts where cohort = '2026-12' and course = 'start' and day = '2026-12-08';
