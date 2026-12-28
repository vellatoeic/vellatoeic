-- 1월 이전 버전 문풀반 RC 교재를 받은 학생 표시(이유희 · 강효영). 이 학생에게만 이전 교재 단어 테스트 답안 버튼이 보여요. 이미 값이 있으면 그대로 · 지우는 것은 없어요.
insert into public.settings (key, value)
select 'old_book:2027-01', string_agg(id::text, ',' order by created_at) from public.applications
where cohort = '2027-01' and name in ('이유희', '강효영') and kind = 'online' and pickup = 'delivery' and course in ('solve', 'intensive') and status in ('paid', 'shipped')
having count(*) = 2
on conflict (key) do nothing;

select a.name, a.course, a.status from public.settings s join public.applications a on a.id::text = any(string_to_array(s.value, ',')) where s.key = 'old_book:2027-01' order by a.name;
