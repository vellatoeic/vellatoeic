-- 스터디 인증 사진 중 소개 화면(둘러보기 · YBM 서면센터)에 올린 것 기록: study_proofs.featured (학생 동의 + 쌤이 고른 사진의 사본 경로). 칸 하나 추가만 해요.
alter table public.study_proofs add column if not exists featured jsonb not null default '[]'::jsonb;
select count(*) as proofs from public.study_proofs;
