-- 스터디 인증에 '스터디한 범위' 칸 추가 (2026-12-07 Vella: 어떤 범위를 어디까지 했는지 적기). 칸만 더해요 · 지우는 것 없음.
alter table public.study_proofs add column if not exists scope text not null default '';
select count(*) as proofs from public.study_proofs;
