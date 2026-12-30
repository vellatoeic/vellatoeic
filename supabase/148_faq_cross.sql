-- 자주 묻는 질문: '오전반인데 저녁반 강의도 볼 수 있나요?' → 신청한 시간대 외 수강은 교차수강한 날에 가능 (2026-12-31 Vella)
update public.faq_items
set question = '내가 신청한 시간대 외에 들을 수 있어요?',
    answer = '교차수강을 신청한 날에는 가능해요. 강의실 아래 메뉴 [교차수강]에서 날짜와 시간대를 골라 주세요.' || chr(10) || '현장은 수업 전날까지, 불라방은 당일까지 신청할 수 있어요. 다시 보기는 등록한 시간대 강의로 볼 수 있어요.'
where question = '오전반인데 저녁반 강의도 볼 수 있나요?';
select question, left(answer, 50) a, audience from public.faq_items where question like '내가 신청한%';
