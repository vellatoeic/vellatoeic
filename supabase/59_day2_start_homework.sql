-- 12/2(DAY 2) 시작반 숙제 글 올리기 (이미 올린 글이 있으면 그대로 둬요) + 숙제 사진 제출 준비 확인
-- Vella가 보낸 카페 글 그대로이고, '카페에 제출' 두 줄만 사이트 제출 문구로 바꿨어요. 지우는 것은 없어요.

begin;

insert into public.homework_posts (cohort, course, day, body) values
  ('2026-12', 'start', '2026-12-02', E'RC\n\n0. 문제집 5p\n+틀린문제 오답노트 작성\n(본 교재 뒷편에 오답노트 있습니다-!)\n▶ 오답노트를 사진 찍어 아래 [숙제 사진 올리기]로 제출하기\n(오답노트 작성법은 단톡방 안내를 확인해 주세요)\n\n1. 문제집 6p\n주어/동사 표시!\n\n2. 개념집 12-13p\n명사의 생김새, 명사 자리 정답 암기\n\n3. 문제집 8p\n명사 실전문제 10-18번 풀기\n\n4. 단어일기 DAY 2\n(본 교재 뒷편에 있습니다-!)\n모두 암기해오기\n\nLC\n\n0. LC 음원 ''모두'' 다운 받기\n홈페이지 ''강의실''에서 확인 가능해요:)\n\n1. 10p\n핵심어휘 ''동사 위주'' 암기\n\n2. 11p\n해석하기\n스크립트 보지 않고 음원을 들으며 해석\n▶ 사진 찍어 아래 [숙제 사진 올리기]로 제출하기')
on conflict (cohort, course, day) do nothing;

commit;

select course, day, length(body) as chars, jsonb_array_length(photos) as post_photos from public.homework_posts where cohort = '2026-12' order by day, course;
-- 숙제 제출 현황: 날짜별 제출 기록 수 · 그중 사진으로 낸 수 · 보관함에 실제로 올라간 파일 수
select h.day, count(*) as records, count(*) filter (where jsonb_array_length(h.photos) > 0) as with_photos
from public.homework h join public.applications a on a.id = h.app_id where a.cohort = '2026-12' group by 1 order by 1;
select count(*) as files_in_bucket, coalesce(round(sum((metadata->>'size')::numeric) / 1024), 0) as total_kb from storage.objects where bucket_id = 'homework';
