-- 스터디 인증에 '셀프 스터디' 표시 추가 (2026-12-07 Vella: 조 스터디에 못 오는 학생은 셀프 스터디로 혼자 인증). 칸만 더해요 · 지우는 것 없음.
alter table public.study_proofs add column if not exists self boolean not null default false;
select count(*) as proofs, count(*) filter (where self) as self_proofs from public.study_proofs;
