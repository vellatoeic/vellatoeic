-- 특강 후기 캡처를 쌤이 볼 수 있게: 후기 확인 기록에 사진 경로 칸(image_path)을 더해요. 사진은 비공개 보관함에 두고 특강 3일 뒤 자동으로 지워요. 칸만 더하고 지우는 것은 없어요.
alter table public.special_review_passes add column if not exists image_path text;

select count(*) as passes, count(image_path) as with_photo from public.special_review_passes;
