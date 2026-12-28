-- 교재 데스크 수령 장소 8층 데스크 → 1층 데스크: 자주 묻는 질문(faq_items) 문구만 바꿔요 (2026-12-28, 신청·납부 데이터는 그대로)
update public.faq_items set answer = replace(answer, '8층 데스크', '1층 데스크') where answer like '%8층 데스크%';
update public.faq_items set question = replace(question, '8층 데스크', '1층 데스크') where question like '%8층 데스크%';
select question, answer from public.faq_items where answer like '%1층 데스크%' or question like '%1층 데스크%';
