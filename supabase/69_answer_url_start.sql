-- 시작반 12월 답안 확인 링크(블로그 RC 답안 글) 넣기: 학생 숙제 칸에 [답안 확인] 버튼이 떠요. 설정 한 줄만 넣어요.
insert into public.settings (key, value) values ('answer_url:2026-12:start', 'https://blog.naver.com/vella_toeic/224503936811')
on conflict (key) do update set value = excluded.value;

select key, value from public.settings where key like 'answer_url:2026-12:%' order by key;
