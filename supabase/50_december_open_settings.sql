-- 12월 개강 설정: 학생 로그인 방식 예약(12/1 0시부터 '구글·카카오만') + 현재 모집 기수 2026-12. 설정 2줄만 저장해요(지우는 내용 없음, 여러 번 실행해도 안전).

begin;

-- 실행 전 값 (참고)
select key, value from public.settings where key in ('login_mode', 'login_mode_schedule', 'current_cohort') order by key;

-- 1) 로그인 방식 예약: 2026-12-01 00:00(한국)부터 구글·카카오만. 그 전까지는 지금 방식(login_mode) 그대로.
--    관리 첫 화면 '학생 로그인 방식'에서 방식을 골라 [저장]하면 이 예약은 지워져요.
insert into public.settings (key, value) values ('login_mode_schedule', 'social|2026-12-01T00:00:00+09:00')
on conflict (key) do update set value = excluded.value;

-- 2) 현재 모집 기수: 12월 (관리 화면 기본 기수·입금 대기·첫날 교재 명단 기준)
insert into public.settings (key, value) values ('current_cohort', '2026-12')
on conflict (key) do update set value = excluded.value;

commit;

select key, value from public.settings where key in ('login_mode', 'login_mode_schedule', 'current_cohort') order by key;
