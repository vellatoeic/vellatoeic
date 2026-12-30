-- 강의실 칸이 '별도공지'라 확인 필요로 간 1월 현장 수강증 3건: 이름·반·시간이 신청과 같아 확인됨으로 (2026-12-31 Vella 확인)
with ok as (
  update public.receipt_checks c set status = 'approved', decided_at = now()
  from public.applications a
  where a.id = c.application_id and c.status = 'review' and a.receipt_status = 'review' and a.cohort = '2027-01' and a.kind = 'onsite'
    and c.reasons::text like '%강의실 칸%' and jsonb_array_length(to_jsonb(c.reasons)) = 1
    and replace(c.receipt_name, ' ', '') = replace(a.name, ' ', '')
    and to_jsonb(c.classes)->0->>'course' = a.course and to_jsonb(c.classes)->0->>'track' = a.track and to_jsonb(c.classes)->0->>'slot' = a.slot
  returning a.id
)
update public.applications set receipt_status = 'approved' where id in (select id from ok);
select receipt_status, count(*) from public.applications where cohort = '2027-01' and status in ('paid','shipped') group by 1;
