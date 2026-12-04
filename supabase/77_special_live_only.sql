-- 특강은 실시간으로만(다시 보기 없음): FAQ 답을 맞춰요. 여러 번 실행해도 안전해요.
-- 2026-12-04 Vella: 특강은 현장·불라방 모두 100% 실시간. 질문 문구가 같은 행만 바꿔요.

update public.faq_items
set question = '특강을 놓쳤어요. 다시 볼 수 있나요?',
    answer = '특강은 현장·불라방 모두 실시간으로만 진행돼요. 다시 보기가 없으니 특강 시간에 꼭 함께해 주세요.'
where question in ('지난 특강 다시 볼 수 있나요?', '특강을 놓쳤어요. 다시 볼 수 있나요?');

-- 확인: 특강·다시 보기가 들어간 FAQ
select question, left(answer, 80) as answer, audience
from public.faq_items
where question like '%특강%' or answer like '%특강%다시%' or answer like '%다시%특강%';
