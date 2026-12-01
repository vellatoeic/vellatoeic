-- 12/1(DAY 1) 숙제 글 2개 올리기(시작반·문풀반, 이미 있으면 그대로 둠) + 수강증 카드가 아닌 화면을 올린 신청 1건에 '수강증 다시 올려 주세요' 표시
-- 숙제 글은 Vella가 보낸 카페 글 그대로예요([출석·숙제]에서 언제든 고칠 수 있어요). 지우는 것은 없어요.

begin;

insert into public.homework_posts (cohort, course, day, body) values
  ('2026-12', 'start', '2026-12-01', E'RC\n\n1. 개념집 진도 복습\n별표 위주 필기는 반드시 암기!\n\n2. 문제집 5p 풀기\n\n3. 문제집 6p 주어, 동사 표시\n\n4. 단어일기 DAY 1\n(RC 본 교재 뒷편에 있습니다-!)\n모두 암기해오기\n\nLC\n\n1. 영어발음 뽀개기\n필기 위주 복습'),
  ('2026-12', 'solve', '2026-12-01', E'RC\n\n1. RC 진도 복습\n필기 위주 반드시 암기!\n\n2. 문제집 ~TEST 21 풀기\n답안은 아래 [답안 확인]에서 확인\n\n3. 단어일기 DAY 1\n(RC 본 교재 뒷편에 있습니다-!)\n모두 암기해오기\n\nLC\n\n1. 영어발음 뽀개기\n필기 위주 복습')
on conflict (cohort, course, day) do nothing;

-- 수강증 확인 필요(review)인 12월 신청 중, 읽은 사진에 수강증 카드가 없던 신청 → 학생 화면에 재업로드 안내
update public.applications a set receipt_status = 'retry'
where a.cohort = '2026-12' and a.receipt_status = 'review'
  and exists (select 1 from public.receipt_checks r where r.application_id = a.id and r.status = 'review' and r.reading->>'card' = 'false');

commit;

select course, day, left(body, 30) as body_head from public.homework_posts where cohort = '2026-12' order by course;
select left(name, 1) || '**' as name, course, track, slot, receipt_status from public.applications where cohort = '2026-12' and receipt_status in ('retry', 'review');
