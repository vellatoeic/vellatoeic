-- 강의 열람 연장권: 학생별 열람 마감일(applications.view_extended_until) + 12월 연장권 14명 1/21까지
alter table applications add column if not exists view_extended_until date;
update applications set view_extended_until = '2027-01-21'
where cohort = '2026-12' and status in ('paid','shipped') and id in (
'97f5f48e-7a02-41cd-ac6a-f7b9b6b822a1','0083bfcd-219b-42a2-85f3-1a19ac920f79','13fe748e-3f9d-4339-a999-08158ef9abb7','575c6d5f-3cbe-486b-9c24-8688836eb6fc',
'0d9c3fe7-f407-47c4-8419-187ecd97c809','6e4f798f-5465-43b2-a72a-03d0a90e17fe','e1f4ca21-190b-46ac-b51a-a05cf893e27d','96060ea2-c59c-4c42-bd32-7f17a4b61ab2',
'95b2ed04-67be-4994-9e94-51be8fc1f691','79fdf565-b424-4387-92a6-c3a9f3b9effc','23e282d1-42a9-4c66-8ff3-3762450baaae','0a058692-de8a-481c-b521-68ba4d17e7d1',
'9bc02c4e-9fed-4bd0-87eb-bdabf54a2869','b87e376d-cb8d-42a2-8414-3b482472f989');
select name, course, track, kind, view_extended_until from applications where view_extended_until is not null order by name;
