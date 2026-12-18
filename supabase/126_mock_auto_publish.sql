-- 모의고사 회차는 받는 즉시 공개 (2026-12-18 Vella: 누르지 않아도 학생이 바로 보게). 새 회차의 기본값만 바꿔요 · 이미 있는 회차는 그대로 · 지우는 것은 없어요.
-- 관리 [모의고사]의 [비공개로] 버튼은 그대로라 필요하면 숨길 수 있어요.

alter table public.firsttoeic_exams alter column published set default true;
alter table public.firsttoeic_exams alter column published_at set default now();

select column_name, column_default from information_schema.columns where table_schema = 'public' and table_name = 'firsttoeic_exams' and column_name in ('published', 'published_at') order by column_name;
select title, published from public.firsttoeic_exams order by exam_date desc;
