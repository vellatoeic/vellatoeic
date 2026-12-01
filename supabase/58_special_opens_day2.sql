-- 특강 신청은 수업 2일차부터: 12/5 특강의 신청 오픈 시각을 12/2(수) 0시로 (오픈 시각이 비어 있을 때만)
-- 이미 들어온 신청은 그대로예요. 지우는 것은 없어요.

begin;

update public.special_lectures set opens_at = '2026-12-02T00:00:00+09:00'
where event_date = '2026-12-05' and opens_at is null;

commit;

select event_date, title, opens_at at time zone 'Asia/Seoul' as opens_kst, deposit_required, review_required, published,
       (select count(*) from public.special_lecture_registrations r where r.special_lecture_id = s.id and r.deposit is distinct from 'cancelled') as registrations
from public.special_lectures s where event_date >= '2026-12-01' order by event_date;
