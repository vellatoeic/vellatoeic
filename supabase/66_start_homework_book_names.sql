-- 시작반 숙제 글의 교재 위치 문구 바로잡기 (2026-12-03 Vella): 오답노트 = '개념집' 뒷편, 단어일기 = 'RC 교재' 뒷편 ('본 교재'라고 쓰지 않기). 글자만 바꾸는 UPDATE예요.
update public.homework_posts
set body = replace(replace(body, '본 교재 뒷편에 오답노트', '개념집 뒷편에 오답노트'), '(본 교재 뒷편에 있습니다', '(RC 교재 뒷편에 있습니다')
where course = 'start' and body like '%본 교재 뒷편%';

select day, course, (regexp_matches(body, '[^\n]*뒷편[^\n]*', 'g'))[1] as line from public.homework_posts where cohort = '2026-12' order by day, course;
