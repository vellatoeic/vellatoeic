-- 스터디 인증 게시판 주소가 비어 있어 스터디 공지의 [인증하러 가기] 버튼이 숨겨져 있었어요 → 10월 공지에 쓰던 카페 '문풀반 스터디 인증' 게시판 주소를 넣어요 (이미 값이 있으면 그대로).
insert into public.settings (key, value) values ('study_board_url', 'https://cafe.naver.com/f-e/cafes/30983039/menus/45?viewType=L')
on conflict (key) do update set value = excluded.value where coalesce(public.settings.value, '') = '';

select key, value from public.settings where key = 'study_board_url';
select left(title, 30) as title, popup, repeat_monthly, repeat_days, repeat_after_week1, link_url from public.site_notices where repeat_monthly order by created_at;
