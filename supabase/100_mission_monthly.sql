-- 첫 수업 미션: 매달 새로 하는 소개(intro_cohort = 소개를 저장한 달) + '벨라토익을 어떻게 알고 왔나요'(heard_from) 칸 추가. 칸만 더하고 지우는 것은 없어요.
alter table public.student_missions add column if not exists intro_cohort text;
alter table public.student_missions add column if not exists heard_from text;

select count(*) as records, count(intro_at) as intro_done, count(intro_cohort) as intro_cohort_set from public.student_missions;
select a.cohort, count(*) as records, count(m.intro_at) as intro_done from public.student_missions m join public.applications a on a.id = m.app_id where a.cohort >= '2026-12' group by a.cohort order by a.cohort;
