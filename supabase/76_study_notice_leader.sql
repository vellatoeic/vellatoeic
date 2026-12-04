-- 스터디 공지(현장용) 문구: 스터디 인증은 조장이 대표로 올려요 (2026-12-04 Vella). 글자만 바꾸는 UPDATE예요.
update public.site_notices
set sections = replace(sections::text, '홈페이지 **''스터디 인증''**에 사진을 올리면 **스터디 완료!**', '**조장이** 홈페이지 **''스터디 인증''**에 사진을 올리면 우리 조 **스터디 완료!**')::jsonb
where repeat_monthly and title like '%스터디%' and title like '%802호%';
select left(title, 26) as title, (sections::text like '%조장이** 홈페이지%') as leader_line from public.site_notices where repeat_monthly order by created_at;
