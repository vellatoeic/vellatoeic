-- 12/18 특강: 최지원 학생 신청이 들어와서 '한 학생만 늦게 신청' 예외를 닫아요 (2026-12-17 Vella). 값만 비워요.

update public.settings set value = '' where key = 'special_late';

select (select value from public.settings where key = 'special_late') as special_late, r.mode, to_char(r.created_at + interval '9 hours','MM-DD HH24:MI') as at from public.special_lecture_registrations r where r.name = '최지원' and r.special_lecture_id = '3222b138-c3f5-4a0a-9e88-bbbb79ca5d3c';
