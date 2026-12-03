-- 단어 테스트 답안 표 (시작반 VOCA Test 1~18): 숙제 글에 '단어일기 DAY n' 테스트가 나오면 그 번호 답안을 학생 숙제 칸에 자동으로 보여줘요. 답안 내용은 쌤 자료라 저장소에 올리지 않고 DB에만 넣어요.
create table if not exists public.voca_answers (
  course text not null,
  test_no int not null,
  items jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (course, test_no)
);
alter table public.voca_answers enable row level security;
