-- 문풀반 스터디 인증란(study_proofs: 학생이 스터디 사진 + 막힌 문제 번호를 올려요, 카페 '스터디 인증' 게시판 대신) + 스터디 공지 문구 고치기('이번 달도' 빼기 · 카페 인증/숙제 댓글 → 사이트 스터디 인증) + [인증하러 가기] 주소를 사이트로. 지우는 것은 없어요.
create table if not exists public.study_proofs (
  id uuid primary key default gen_random_uuid(),
  app_id uuid not null references public.applications(id) on delete cascade,
  cohort text not null,
  day text not null,
  photos jsonb not null default '[]'::jsonb,
  stuck text not null default '',
  share_ok boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (app_id, day)
);
create index if not exists study_proofs_cohort_idx on public.study_proofs (cohort, day);
alter table public.study_proofs enable row level security;

update public.site_notices set
  title = replace(title, '이번 달도 ', ''),
  lead = replace(replace(lead, '이번 달도 **수업 30분 전 802호**에서 스터디를 진행해요.', '**다음 수업부터 스터디를 시작해요.** 수업 30분 전 **802호**에서 만나요.'), '이번 달도 스터디를 진행해요.', '**다음 수업부터 스터디를 시작해요.**'),
  sections = replace(replace(replace(sections::text,
    '조원 모두 설명이 어렵거나 풀이가 엇갈린 문제는 **조장이 숙제 게시글에 문제 번호**를 적어 주세요', '조원 모두 설명이 어렵거나 풀이가 엇갈린 문제는 **조장이 스터디 인증을 올릴 때 문제 번호**를 함께 적어 주세요'),
    '네이버 카페 **''문풀반 스터디 인증''** 게시판에 인증 글을 남기면 **스터디 완료!**', '홈페이지 **''스터디 인증''**에 사진을 올리면 **스터디 완료!** (아래 [인증하러 가기])'),
    '헷갈린 문제 번호를 숙제 게시글 댓글로 남겨 주세요', '헷갈린 문제 번호를 스터디 인증에 함께 적어 주세요')::jsonb
where repeat_monthly and title like '%스터디%';
update public.site_notices set sections = replace(sections::text, '문제 번호를 **숙제 게시글 아래 댓글**로 남겨 주세요', '문제 번호를 **스터디 인증을 올릴 때 함께** 적어 주세요')::jsonb
where repeat_monthly and title like '%스터디%';

update public.settings set value = 'https://vellatoeic.vercel.app/class/study' where key = 'study_board_url';

select title, left(lead, 44) as lead, (sections::text like '%카페%') as has_cafe, (sections::text like '%게시글%') as has_post from public.site_notices where repeat_monthly order by created_at;
select key, value from public.settings where key = 'study_board_url';
