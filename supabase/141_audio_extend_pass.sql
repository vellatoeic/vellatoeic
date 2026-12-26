-- 연장권 14명: LC 음원도 강의 연장 날짜(1/21)까지 (2026-12-26 Vella: 음원·자료도 연장)
update applications set audio_extended_until = view_extended_until where view_extended_until is not null and (audio_extended_until is null or audio_extended_until < view_extended_until);
select name, course, track, view_extended_until, audio_extended_until from applications where view_extended_until is not null order by name;
