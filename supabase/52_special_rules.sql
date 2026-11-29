-- 특강마다 규칙 칸 추가: 보증금 여부(deposit_required) · 네이버 후기 필요(review_required) · 신청 오픈 시각(opens_at) + 후기 확인 기록 표(special_review_passes)
-- 새 칸·새 표만 추가하고 12월 특강 2개의 규칙 값을 넣어요. 지우는 내용 없음, 여러 번 실행해도 안전.

begin;

-- deposit_required: 비어 있음 = 예전 날짜 규칙(11월까지 보증금, 12월부터 없음) · true = 현장 신청(수강생·비수강생) 보증금 1만 원 · false = 보증금 없음
alter table public.special_lectures add column if not exists deposit_required boolean;
-- review_required: 수강생은 네이버 후기 캡처가 확인돼야 신청할 수 있어요 (비수강생은 해당 없음)
alter table public.special_lectures add column if not exists review_required boolean not null default false;
-- opens_at: 이 시각부터 신청을 받아요 (비어 있으면 공개하면 바로)
alter table public.special_lectures add column if not exists opens_at timestamptz;

-- 후기 확인 기록 (사진은 저장하지 않고 지문만 남겨요: 같은 캡처를 다른 학생이 쓰는 것을 막아요)
create table if not exists public.special_review_passes (
  special_lecture_id uuid not null references public.special_lectures(id) on delete cascade,
  application_id uuid not null references public.applications(id) on delete cascade,
  image_hash text,
  via text not null default 'ocr' check (via in ('ocr', 'admin')),
  created_at timestamptz not null default now(),
  primary key (special_lecture_id, application_id)
);
create index if not exists special_review_passes_hash_idx on public.special_review_passes (image_hash);
alter table public.special_review_passes enable row level security;
grant select, insert, update, delete on public.special_review_passes to service_role;

-- 12월 특강 규칙 (2026-11-29 Vella): 1회차 12/5 = 보증금(수강생·비수강생), 2회차 12/19 = 보증금 없음 · 수강생은 네이버 후기 · 12/14(월) 0시부터 신청
update public.special_lectures set deposit_required = true where event_date = date '2026-12-05';
update public.special_lectures set deposit_required = false, review_required = true, opens_at = timestamptz '2026-12-14 00:00:00+09' where event_date = date '2026-12-19';

commit;

notify pgrst, 'reload schema';

select event_date, title, published, deposit_required, review_required, opens_at from public.special_lectures where event_date >= date '2026-12-01' order by event_date;
