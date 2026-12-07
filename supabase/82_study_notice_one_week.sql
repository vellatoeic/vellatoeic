-- 스터디 안내 팝업은 1주일만 (2026-12-07 Vella): '4일차 수업 뒤부터' 뜨는 매달 반복 공지의 기간을 개강일부터 25일 → 11일로. 12월은 12/5(토)~12/11(금). 숫자만 바꾸는 UPDATE예요.
select title, repeat_days as before_days from public.site_notices where repeat_monthly and repeat_after_week1;
update public.site_notices set repeat_days = 11 where repeat_monthly and repeat_after_week1;
select title, repeat_days, popup from public.site_notices where repeat_monthly and repeat_after_week1;
