-- 교재비 할인(후기 이벤트): 신청서에 할인 금액 칸을 더해요. amount는 할인된 최종 금액, discount는 깎아 준 금액(없으면 0). 지우는 것은 없어요.
alter table public.applications add column if not exists discount integer not null default 0;
select count(*) as apps, count(*) filter (where discount > 0) as discounted from public.applications;
