-- 1월(2027-01) 일정표 저장: 1/4(월) 개강 ~ 1/28(목) 종강 16회(월수반 1/4부터 · 화목반 1/5부터 각 8회), 공휴일 1/1 신정, 특강 초안 2개(1/9 PART 5-6 맛보기 특강 · 1/23 적중 모의고사 + 풀이). [일정표 저장] 버튼과 같은 값이에요(Vella 요청). 지우는 것은 없어요.

insert into public.settings (key, value) values
  ('schooldays_2027-01_start-all', '["2027-01-04","2027-01-05","2027-01-06","2027-01-07","2027-01-11","2027-01-12","2027-01-13","2027-01-14","2027-01-18","2027-01-19","2027-01-20","2027-01-21","2027-01-25","2027-01-26","2027-01-27","2027-01-28"]'),
  ('schooldays_2027-01_solve-all', '["2027-01-04","2027-01-05","2027-01-06","2027-01-07","2027-01-11","2027-01-12","2027-01-13","2027-01-14","2027-01-18","2027-01-19","2027-01-20","2027-01-21","2027-01-25","2027-01-26","2027-01-27","2027-01-28"]'),
  ('schooldays_2027-01_intensive-all', '["2027-01-04","2027-01-05","2027-01-06","2027-01-07","2027-01-11","2027-01-12","2027-01-13","2027-01-14","2027-01-18","2027-01-19","2027-01-20","2027-01-21","2027-01-25","2027-01-26","2027-01-27","2027-01-28"]'),
  ('schooldays_2027-01_start-mw', '["2027-01-04","2027-01-06","2027-01-11","2027-01-13","2027-01-18","2027-01-20","2027-01-25","2027-01-27"]'),
  ('schooldays_2027-01_solve-mw', '["2027-01-04","2027-01-06","2027-01-11","2027-01-13","2027-01-18","2027-01-20","2027-01-25","2027-01-27"]'),
  ('schooldays_2027-01_start-tt', '["2027-01-05","2027-01-07","2027-01-12","2027-01-14","2027-01-19","2027-01-21","2027-01-26","2027-01-28"]'),
  ('schooldays_2027-01_solve-tt', '["2027-01-05","2027-01-07","2027-01-12","2027-01-14","2027-01-19","2027-01-21","2027-01-26","2027-01-28"]'),
  ('holidays_2027-01', '{"2027-01-01":"신정"}'),
  ('special_dates:2027-01', '[{"date":"2027-01-09","title":"PART 5-6 맛보기 특강"},{"date":"2027-01-23","title":"적중 모의고사 + 풀이"}]'),
  ('special_weekday:2027-01', '6')
on conflict (key) do update set value = excluded.value;

insert into public.settings (key, value) values ('timetable_saved:2027-01', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))
on conflict (key) do update set value = excluded.value;

-- 특강은 공개 전 초안으로 만들어요(같은 날짜 특강이 없을 때만). 1회차 = 보증금 · 수업 2일차(1/5) 0시 오픈 / 2회차 = 후기 · 특강 주 월요일(1/18) 0시 오픈 (매달 기본 규칙)
insert into public.special_lectures (event_date, title, starts_at, ends_at, registration_deadline, published, deposit_required, review_required, opens_at)
select date '2027-01-09', 'PART 5-6 맛보기 특강', time '10:00', null, null, false, true, false, timestamptz '2027-01-04T15:00:00Z'
where not exists (select 1 from public.special_lectures where event_date = date '2027-01-09');

insert into public.special_lectures (event_date, title, starts_at, ends_at, registration_deadline, published, deposit_required, review_required, opens_at)
select date '2027-01-23', '적중 모의고사 + 풀이', time '10:00', null, null, false, false, true, timestamptz '2027-01-17T15:00:00Z'
where not exists (select 1 from public.special_lectures where event_date = date '2027-01-23');

select key, left(value, 70) as val from public.settings where key like '%2027-01%' order by key;
select event_date, title, starts_at, published, deposit_required, review_required, opens_at from public.special_lectures where event_date >= date '2027-01-01' order by event_date;
