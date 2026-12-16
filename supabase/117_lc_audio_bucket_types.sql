-- 보관함 lc-audio가 예전 설정대로 zip 파일만 받아서 pdf·mp3 등이 안 올라갔어요 → 파일 종류 제한을 풀어요(종류 검사는 사이트가 확장자로 해요 · 비공개 그대로). 설정 한 줄만 바꿔요.
update storage.buckets set allowed_mime_types = null where id = 'lc-audio';
select id, public, file_size_limit, allowed_mime_types from storage.buckets where id = 'lc-audio';
