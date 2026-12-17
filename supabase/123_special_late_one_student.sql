-- 12/18 특강: 최지원 학생만 마감 뒤에도 신청할 수 있게 열어요 (2026-12-17 Vella · 다른 학생은 17:10 마감 그대로). 지우는 것은 없어요.
-- settings special_late = "특강id|신청id|마감 시각". 배포에 몇 분이 걸려 학생이 실제로 누를 수 있게 17:30까지로 넣었어요(Vella 요청은 17:20).

insert into public.settings (key, value) values ('special_late', '3222b138-c3f5-4a0a-9e88-bbbb79ca5d3c|65e19666-9220-43c7-9a85-2cc9054f4f65|2026-12-17T17:30:00+09:00')
on conflict (key) do update set value = excluded.value;

select key, value from public.settings where key = 'special_late';
