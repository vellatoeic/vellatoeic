-- 학생 특이사항(쌤만 보는 메모) 칸 추가: student_profiles.admin_note (개인번호별 → 달이 바뀌어도 이어져요)
-- 새 칸만 추가해요. 기존 정보는 그대로예요(여러 번 실행해도 안전).

begin;

alter table public.student_profiles add column if not exists admin_note text;

commit;

notify pgrst, 'reload schema';

select count(*) as profiles, count(admin_note) as with_note from public.student_profiles;
