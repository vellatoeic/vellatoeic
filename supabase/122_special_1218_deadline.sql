-- 12/18 특강(적중 모의고사 + 풀이) 신청 마감을 10분 늦춰요: 12/17 17:00 → 17:10 (2026-12-17 Vella). 지우는 것은 없어요.

update public.special_lectures set registration_deadline = '2026-12-17T17:10:00+09:00' where id = '3222b138-c3f5-4a0a-9e88-bbbb79ca5d3c' and registration_deadline is null;

select title, event_date, to_char(registration_deadline at time zone 'Asia/Seoul', 'MM-DD HH24:MI') as deadline_kst from public.special_lectures where id = '3222b138-c3f5-4a0a-9e88-bbbb79ca5d3c';
