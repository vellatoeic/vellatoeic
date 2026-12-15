-- 12/18 특강 다시 보기 마감일을 1/3 → 12/24(12월 종강일)로 바꿔요(Vella: 녹화본은 종강일까지만). 1행만 고치고 지우는 것은 없어요.
update public.special_lectures set replay_until = '2026-12-24' where event_date = '2026-12-18';

select event_date, title, replay_until from public.special_lectures where replay_until is not null;
select value from public.settings where key = 'schooldays_2026-12_start-all';
