-- 스터디 인증은 조장이 대표로 올려요 (2026-12-04 Vella): 함께한 조원 이름을 적는 칸 추가(study_proofs.members). 칸 하나 추가만 해요.
alter table public.study_proofs add column if not exists members text not null default '';
select count(*) as proofs from public.study_proofs;
