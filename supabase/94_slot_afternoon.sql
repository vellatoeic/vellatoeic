-- 방학 시간표(1~2월 3타임)용 '오후반(af)' 시간대를 받을 수 있게 해요. 신청(applications.slot)과 강의(lectures.slot)의 '오전/저녁만' 규칙을 '오전/오후/저녁'으로 바꿔요. 데이터는 지우거나 바꾸지 않아요.

alter table public.applications drop constraint if exists applications_slot_check;
alter table public.applications add constraint applications_slot_check check (slot in ('am', 'af', 'pm'));

alter table public.lectures drop constraint if exists lectures_slot_check;
alter table public.lectures add constraint lectures_slot_check check (slot in ('am', 'af', 'pm'));

select conrelid::regclass as tbl, conname, pg_get_constraintdef(oid) as rule from pg_constraint where conname in ('applications_slot_check', 'lectures_slot_check') order by 1;
select 'applications' as tbl, slot, count(*) from public.applications group by slot union all select 'lectures', slot, count(*) from public.lectures group by slot order by 1, 2;
