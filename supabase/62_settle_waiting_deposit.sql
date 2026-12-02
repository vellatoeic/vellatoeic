-- '신청서 없는 입금'에 남아 있던 3만 원 입금 1건을, 이미 납부 확인된 신청(입금자명을 '이름(아빠)'로 적은 학생)에 연결해 목록에서 빼기
-- 입금 기록 1건의 상태만 바꿔요. 신청·납부 상태는 그대로예요. 지우는 것은 없어요.

begin;

update public.deposit_events e
set result = 'resolved', application_id = a.id
from public.applications a
where e.result = 'waiting' and e.amount = a.amount and a.cohort = '2026-12' and a.status in ('paid', 'shipped')
  and regexp_replace(regexp_replace(a.depositor, '[(（\[][^)）\]]*[)）\]]', '', 'g'), '\s+', '', 'g') = regexp_replace(e.name, '\s+', '', 'g')
  and a.depositor <> e.name
  and e.received_at between a.created_at - interval '14 days' and coalesce(a.paid_at, now()) + interval '1 day';

commit;

select result, count(*) from public.deposit_events where received_at > now() - interval '7 days' group by 1 order by 1;
