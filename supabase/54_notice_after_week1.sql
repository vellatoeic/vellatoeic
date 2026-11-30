-- 매달 반복 공지를 '개강 1주차 수업이 끝난 뒤'부터 띄우는 칸 추가(site_notices.repeat_after_week1) + 스터디 안내 공지 2개에 적용
-- 새 칸만 추가하고 공지 2개의 이 칸만 켜요. 공지 글·기간·대상은 그대로예요(여러 번 실행해도 안전).

begin;

alter table public.site_notices add column if not exists repeat_after_week1 boolean not null default false;

-- 스터디 안내(매달 반복 2개): 1주차 마지막 수업 다음 날부터 (12월은 12/4(금) 수업 뒤 → 12/5(토)부터)
update public.site_notices set repeat_after_week1 = true where repeat_monthly and title like '%스터디%';

commit;

notify pgrst, 'reload schema';

select title, repeat_monthly, repeat_days, repeat_after_week1 from public.site_notices where repeat_monthly order by created_at;
