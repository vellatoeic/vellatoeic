-- 12월 2회차 특강(적중 모의고사 + 풀이) 날짜를 12/19(토) → 12/18(금)로 바꿔요(Vella 요청). 날짜만 고치고 지우는 것은 없어요. 신청 규칙(후기 필요 · 12/14 0시 오픈)과 시간(10:00~)은 그대로, 마감은 비어 있어 전날(12/17) 17:00이 돼요.

update public.special_lectures
set event_date = date '2026-12-18'
where id = '3222b138-c3f5-4a0a-9e88-bbbb79ca5d3c' and event_date = date '2026-12-19';

select event_date, title, starts_at, ends_at, published, deposit_required, review_required, opens_at, registration_deadline from public.special_lectures where event_date >= date '2026-12-01' order by event_date;
