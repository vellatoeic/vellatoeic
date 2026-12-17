-- 박하영 학생(1월 불라방 · 데스크 수령)만 교재 수령 날짜를 다시 고르게 열어요 (2026-12-17 Vella: 12/18을 골랐는데 1월 교재는 12/28부터). 지우는 것은 없어요.
-- settings pickup_repick = 다시 고를 수 있는 신청 id(쉼표). 학생이 날짜를 다시 고르거나 쌤이 [바꾸기]로 고치면 자동으로 빠져요.

insert into public.settings (key, value)
select 'pickup_repick', a.id::text from public.applications a
where a.name = '박하영' and a.cohort = '2027-01' and a.kind = 'online' and a.pickup = 'classroom' and a.status = 'paid' and a.pickup_date < '2026-12-28'
on conflict (key) do update set value = excluded.value;

select s.key, a.name, a.cohort, a.pickup_date, a.pickup_time from public.settings s join public.applications a on a.id::text = any(string_to_array(s.value, ',')) where s.key = 'pickup_repick';
