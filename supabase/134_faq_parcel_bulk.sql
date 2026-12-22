-- FAQ '불라방 교재 택배는 언제 수령 가능한가요?' 답 고치기 (2026-12-22 Vella: 개강일 전 일괄 발송 · 최종 발송일 이후 등록은 당일/익일 발송). 글만 바꿔요 · 지우는 것은 없어요.

update public.faq_items set answer = replace(replace(answer, '납부가 확인되면 순차적으로 배송됩니다.', '교재는 개강일 전에 일괄 발송됩니다.'), '대부분 당일/익일 택배 발송되며 ', E'최종 발송일 이후에 등록한 경우에는 납부 확인 후 당일/익일 발송됩니다.\n')
where id = '5f0705b2-a093-483e-8eb2-471465e28a34' and answer like '납부가 확인되면 순차적으로 배송됩니다.%';

select n, l from public.faq_items f, regexp_split_to_table(f.answer, E'\n') with ordinality as t(l, n) where id = '5f0705b2-a093-483e-8eb2-471465e28a34' order by n;
