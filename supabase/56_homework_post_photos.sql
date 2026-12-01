-- 숙제 글에 사진 붙이기: homework_posts.photos (보관함 homework 안 '기수/_posts/…jpg' 경로 목록)
-- 새 칸만 추가해요. 이미 올린 숙제 글은 그대로예요(여러 번 실행해도 안전).

begin;

alter table public.homework_posts add column if not exists photos jsonb not null default '[]'::jsonb;

commit;

notify pgrst, 'reload schema';

select count(*) as posts from public.homework_posts;
