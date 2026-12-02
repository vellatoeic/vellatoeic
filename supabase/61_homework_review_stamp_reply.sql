-- 숙제 검사 표시(검사한 시각 · '참 잘했어요' 도장) + 코멘트 답글(학생이 쌤 코멘트에 한 번 답하기) 칸 추가
-- 새 칸만 추가해요. 기존 숙제 기록·코멘트는 그대로예요(여러 번 실행해도 안전).

begin;

-- 쌤이 사진을 보고 넘긴 시각 · 코멘트 없이 넘겼으면 도장(good)
alter table public.homework add column if not exists reviewed_at timestamptz;
alter table public.homework add column if not exists stamp text check (stamp in ('good'));

-- 학생 답글 (코멘트 하나에 한 번, 고쳐 쓸 수 있어요)
alter table public.homework_feedback add column if not exists reply text;
alter table public.homework_feedback add column if not exists replied_at timestamptz;

commit;

notify pgrst, 'reload schema';

select (select count(*) from public.homework where reviewed_at is not null) as reviewed, (select count(*) from public.homework_feedback) as comments;
