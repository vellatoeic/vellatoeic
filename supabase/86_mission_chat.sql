-- 첫 수업 미션에 '단톡방 들어가기'(1월 수업부터)를 넣기 위한 칸 추가. 지우는 것은 없어요.
-- 단톡방은 달마다 새 방이라, 어느 달 방에 들어갔는지(기수)를 적어요. 그 달 신청에서만 완료로 세요.

alter table public.student_missions add column if not exists chat_cohort text;

select count(*) as missions, count(chat_cohort) as chat_done from public.student_missions;
