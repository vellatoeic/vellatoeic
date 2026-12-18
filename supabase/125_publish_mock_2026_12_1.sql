-- 모의고사 '2026-12 1회차 Vella Toeic Vol.1' 공개 (2026-12-18 Vella: 지금 바로 공개). 학생 화면에 점수가 보여요. 지우는 것은 없어요.

update public.firsttoeic_exams set published = true, published_at = now() where exam_date = '2026-12-01' and session = 1 and title = '2026-12 1회차 Vella Toeic Vol.1' and published = false;

select e.title, e.published, to_char(e.published_at + interval '9 hours','MM-DD HH24:MI') as published_kst, (select count(*) from public.firsttoeic_exam_results r where r.exam_id = e.exam_id) as results, (select count(*) from public.firsttoeic_exam_results r where r.exam_id = e.exam_id and r.match_status = 'review') as review from public.firsttoeic_exams e order by e.exam_date desc limit 2;
