-- FAQ 공개 범위: 질문마다 '공개(public)' / '수강생 전용(student)' 구분 칸 추가. 질문·답은 지우거나 바꾸지 않고 구분값만 넣어요(여러 번 실행해도 안전).
-- 공개 = 첫 화면·/faq에 누구나 / 수강생 전용 = 로그인한 수강생에게 강의실 안(/class/faq)에서만

begin;

alter table public.faq_items add column if not exists audience text not null default 'public' check (audience in ('public', 'student'));

-- 수강생 전용: 출석·숙제·스티커판, 데일리 테스트, LC 음원, 특강, 강의실 비밀번호, 지난 강의
update public.faq_items set audience = 'student'
where audience = 'public' and (
  category like '%출석%' or category like '%LC 음원%' or category like '%특강%' or category like '%데일리 테스트%'
  or question in ('강의실 비밀번호를 잊어버렸어요.', '강의실에 강의가 안 보여요.', '라이브를 놓쳤어요.')
);

commit;

notify pgrst, 'reload schema';

select audience, category, count(*) from public.faq_items group by 1, 2 order by 1, 2;
