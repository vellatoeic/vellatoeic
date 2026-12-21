-- 전치사 2 답안 표의 번호를 1~20으로 차례대로 (2026-12-21 Vella: 16~25가 아니라 11~20번). 내용은 그대로, 번호만 바꿔요. 지우는 것은 없어요.

update public.voca_answers v set items = (select jsonb_agg(jsonb_build_array(e->>0, e->>1, n) order by n) from jsonb_array_elements(v.items) with ordinality as t(e, n)), updated_at = now()
where course = 'set:전치사 2' and test_no = 0;

select n, e->>2 as no, e->>0 as word from public.voca_answers v, jsonb_array_elements(v.items) with ordinality as t(e, n) where course = 'set:전치사 2' and n in (1, 10, 11, 20) order by n;
