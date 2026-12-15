-- 특강마다 '다시 보기 마감일'(replay_until) 칸을 더하고, 12/18 특강만 1/3(1월 개강 전날)까지 신청자(현장·불라방)가 자료·녹화본을 볼 수 있게 열어요(Vella 요청). 칸을 더하고 1행만 고쳐요. 지우는 것은 없어요.
alter table public.special_lectures add column if not exists replay_until date;

update public.special_lectures set replay_until = '2027-01-03' where event_date = '2026-12-18';

select event_date, title, replay_until, youtube_id is not null as has_link from public.special_lectures where event_date >= '2026-12-01' order by event_date;
