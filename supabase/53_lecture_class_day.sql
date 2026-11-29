-- 강의마다 '수업 날짜' 칸 추가(lectures.class_day): 격일반은 자기 회차(자기 수업일) 강의만 보고, 스티커판에서 날짜를 누르면 그날 강의가 나와요.
-- 새 칸만 추가하고, 이미 올린 강의는 '올린 날짜(한국 시간)'를 수업 날짜로 채워요. 강의를 지우거나 링크를 바꾸지 않아요(여러 번 실행해도 안전).

begin;

alter table public.lectures add column if not exists class_day date;

-- 이미 올린 강의: 올린 날(한국 날짜) = 수업 날짜 (수업 당일에 링크를 올려 왔어요). 비어 있는 것만 채워요.
update public.lectures set class_day = (created_at at time zone 'Asia/Seoul')::date where class_day is null;

create index if not exists lectures_class_day_idx on public.lectures (cohort, class_day);

commit;

notify pgrst, 'reload schema';

-- 확인: 기수별 강의 수와 수업 날짜 범위
select cohort, count(*) as lectures, min(class_day) as first_day, max(class_day) as last_day, count(distinct class_day) as days
from public.lectures group by cohort order by cohort desc limit 4;
