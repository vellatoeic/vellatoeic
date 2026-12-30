# Supabase SQL 실행 기록

`npm run sql -- supabase/파일.sql`(scripts/run-sql.mjs)로 실행에 성공하면 표에 자동으로 한 줄 추가돼요(파일 이름·날짜·파일 첫 줄 설명). SQL Editor에서 직접 실행한 파일은 Vella가 실행했다고 확인한 뒤 기록해요.
새 작업을 시작하기 전에 이 목록과 `supabase/*.sql`을 대조해 실행 여부가 빠진 파일이 없는지 확인해요.

| 파일 | 실행 확인 | 내용 |
| --- | --- | --- |
| `3_course_books.sql` | 완료 | 과정·격일반·이어듣기 필드 및 교재 데이터 개편 |
| `2_stamps.sql` | 완료 | `4_attendance_late.sql`, `5_homework_stickers.sql`과 함께 실행. 출석·숙제 표 생성 |
| `4_attendance_late.sql` | 완료 | `2_stamps.sql`, `5_homework_stickers.sql`과 함께 실행. 출석 지각 열 추가 |
| `5_homework_stickers.sql` | 완료 | `2_stamps.sql`, `4_attendance_late.sql`과 함께 실행. 숙제 사진 경로를 비워둘 수 있게 변경 |
| `6_repair_runtime_schema.sql` | 완료 | 실행본에서는 Storage 권한 두 줄을 제외하고 마지막에 `notify pgrst, 'reload schema';`를 추가해 실행 |
| `7_special_lectures.sql` | 완료 | 특강 일정·신청 명단·자료 표와 비공개 자료 보관함 생성, 10월 특강 2회 기본값 입력 |
| `8_special_link_application.sql` | 완료 | 특강 신청에 수강 신청 연결 열(application_id) 추가, 특강 전용 비밀번호 열을 비워둘 수 있게 변경 |
| `9_application_slot.sql` | 완료 | 수강 신청에 수강 시간 열(slot: am/pm) 추가 |
| `10_student_missions.sql` | 완료 | 첫 수업 미션 기록 표(student_missions) 생성 |
| `11_lc_audio.sql` | 완료 | LC 교재(lc1/lc2)별 음원 zip 목록 표(lc_audios)와 비공개 보관함(lc-audio) 생성 |
| `12_lecture_slot.sql` | 완료 | 강의에 오전반/저녁반 구분 열(slot: am/pm) 추가 |
| `13_refund_faq.sql` | 완료 | 납부 상태에 환불(refunded) 추가(상태 제약 교체), FAQ 표(faq_items)·질문함 표(student_questions) 생성, FAQ 첫 데이터 25개 입력 |
| `14_special_deposit.sql` | 완료 | 특강 현장 신청 보증금 상태(deposit, deposit_paid_at) 추가, 입금 문자 기록 표(deposit_events) 생성 |
| `15_book_auto_pickup.sql` | 완료 | 데스크 수령 희망 날짜·시간(pickup_date, pickup_time), 입금 기록 application_id 추가, FAQ 카테고리 '📦 수령 안내'·답 2곳 수정, 택배 FAQ 추가 |
| `16_daily_tests.sql` | 완료 | 문풀반 데일리 테스트 결과 표(test_results)·날짜별 번호 수정 표(test_overrides) 생성 |
| `17_notices.sql` | 완료 | 공지 표(site_notices)·공지 확인 기록 표(site_notice_reads) 생성, 첫 공지 2개(현장 스터디·온라인 참여) 입력. 기존 public.notices 표는 건드리지 않음 |
| `18_special_deadline.sql` | 완료 | 특강 신청 마감 일시 칸(registration_deadline) 추가 (비어 있으면 전날 17:00) |
| `19_ybm_orders.sql` | 완료 | YBM 인강 교재 주문 표(ybm_orders) 생성, 입금 기록에 인강 주문 연결 칸(deposit_events.ybm_order_id) 추가, 수강증 비공개 보관함(ybm-proofs) 생성 |
| `20_special_notice_1017.sql` | 완료 | 10/17(토) 특강 마감 안내 공지 1개 입력(대상 전체, 10/16~10/17, 팝업·상단 고정) |
| `21_special_material_note.sql` | 완료 | 특강 자료 안내 문구 칸(special_lectures.material_note) 추가, 10/17 특강 문구 입력(비어 있을 때만) |
| `22_refund_double_tests.sql` | 완료 | 특강 보증금 환불 시각 칸(deposit_refunded_at) 추가, 테스트 두 개 보는 날 표(test_doubles) 생성, 테스트 결과 고유키를 (신청·날짜·종류·번호)로 변경(기존 3칸 규칙 삭제, 데이터 그대로) |
| `23_faq_update.sql` | 완료 | FAQ 답 2개 수정(불라방 특강 듣는 법, 입금 확인 중), 🎤 특강 질문 3개·📝 데일리 테스트 카테고리 질문 3개 추가 |
| `24_monthly_ops.sql` | 완료 | 신청 납부 확인 시각(paid_at)·음원 연장일(audio_extended_until), 공지 매달 반복(repeat_monthly·repeat_days), 공지 확인 기록 기수(cohort) 추가, 입금 기록 결과에 'waiting' 허용(결과 규칙 교체, 데이터 그대로) |
| `25_sticker_gifts.sql` | 완료 | 스티커판 완성 선물 표(gift_items·gift_draws) 생성, 수량을 넘지 않는 뽑기 함수(draw_gift) 생성 |
| `26_delete_student_question.sql` | 완료 | 지난 질문함의 학생 질문 1개 삭제(질문이 정확히 1개일 때만, 표·FAQ는 그대로) |
| `27_deposit_timeout.sql` | 완료 | 신청·인강 주문에 취소 상태(cancelled)·취소 시각·취소 이유·30분 타이머 시작 칸 추가(상태 규칙 교체, 데이터 그대로), FAQ 입금 확인 답 수정 |
| `28_special_drafts.sql` | 완료 | 특강 공개 여부 칸(published, 기존 특강 모두 공개) 추가, 2026-11 특강 요일 금요일 저장, 11/6·11/20 초안 생성(같은 날짜·제목이 없을 때만) |
| `29_faq_view_period.sql` | 완료 | FAQ 답 2개를 열람 기간 공식 규칙(종강일까지)으로 수정: 지난 특강 다시 보기, 라이브를 놓쳤어요(이미 종강일까지면 그대로) |
| `30_books_adjusted.sql` | 완료 | 신청에 교재 직접 수정 표시 칸(books_adjusted, 기존 신청 모두 false) 추가 |
| `31_round_auto.sql` | 완료 | 교재 회차 완전 자동(홀수달 1·짝수달 2)으로 바꾸며 settings의 round_% 덮어쓰기 값 삭제(다른 설정 그대로) |
| `32_study_notices.sql` | 완료 | 스터디 공지 4개 추가(insert만): 11월 현장(802호)·온라인 참여 공지(11/9~11/26, 팝업·상단 고정), 12월부터 매달 반복 현장·온라인 공지(개강일부터 25일) |
| `34_material_links.sql` | 완료 | 새 프로젝트(서울)로 이사한 뒤 새 DB에 실행(이사 스크립트 `--apply`, Vella 확인). LC 음원·특강 자료에 링크 칸(link_url) 추가, 파일 경로(storage_path)를 비워둘 수 있게 변경(데이터 그대로) |
| `35_october_cleanup.sql` | 완료 | 새 DB에 실행(이사 스크립트 `--apply`, Vella 확인). 10월 이전 정규 강의 128개·특강 2개(신청 명단 64명·자료 목록 3개) 삭제, 입금 기록 30건은 남기고 특강 연결만 해제. 공지는 그대로 |
| `36_faq_audio_until_end.sql` | 완료 | FAQ 'LC 음원은 어디서 받나요?' 답을 '강의실 🎧 LC 음원에서 종강일까지 받을 수 있어요. 미리 다운받아 두세요!'로 수정(질문이 정확히 같은 행만) |
| `37_classroom_801.sql` | 완료 | 현장 강의실 703호 → 801호: FAQ 질문·답, 공지 제목·첫 문장·섹션의 '703호' 글자만 '801호'로 바꿈(703호가 들어간 행만) |
| `38_december_schedule.sql` | 완료 · 2026-11-25 · SQL Editor(Vella 실행 확인) | 12월(2026-12) 수업일 7개 반 저장(종합·속성 12/1~12/24 16회, 격일 8회 회차 기준: 월수 12/1~12/23 · 화목 12/2~12/24), 공휴일 12/25 성탄절, 특강 요일 토, 수업일 확인. 특강 초안 12/5 PART 5·12/19 적중 모의고사 추가(없을 때만). 수업일이 틀리면 전부 되돌리는 안전장치 포함. 실행 후 공개 신청 페이지에 '12월 수업 · 12/1~12/24' 확인 |
| `39_social_login.sql` | 완료 · 2026-11-25 · npm run sql | 구글·카카오 로그인 준비: 신청서에 학생 번호 칸(account_id, 모두 비어 있음)·로그인 연결 표(login_links, 0건) 추가. 기존 데이터 그대로(신청 149건) |
| `39_google_login.sql` | 완료 · 2026-11-25 · npm run sql | (쓰지 않음 — 39_social_login 방식으로 결정) 구글 로그인 회원(members)과 수강 신청 연결(member_links) 표 추가 (2026-11-25, 기존 표·데이터는 그대로) |
| `40_receipt_checks.sql` | 완료 · 2026-11-26 · npm run sql | 수강증 자동 확인: 읽은 기록 표(receipt_checks) · 신청서의 수강증 상태 칸(applications.receipt_status) · 비공개 사진 보관함(receipts) 추가 |
| `41_address_detail.sql` | 완료 · 2026-11-26 · npm run sql | 택배 상세주소 따로 저장: 신청서(applications)·YBM 인강 주문(ybm_orders)에 상세주소 칸(address_detail)만 추가해요. 여러 번 실행해도 안전해요. |
| `43_mock_scores.sql` | 완료 · 2026-11-27 · npm run sql | 모의고사 성적(첫토익 연동) + 학생 개인번호 6자리: 새 표 2개(student_numbers · firsttoeic_exam_results)와 신청서의 개인번호 칸(applications.student_no)만 추가해요. 여러 번 실행해도 안전해요. |
| `44_student_profiles.sql` | 완료 · 2026-11-27 · npm run sql | 학생 '내 정보'(처음 로그인 뒤 한 장씩 묻기): 휴대폰 번호(동명이인 구분) · 목표 점수 · 토익 공부 이유를 개인번호별로 저장하는 새 표(student_profiles)만 추가해요. 여러 번 실행해도 안전해요. |
| `45_login_mode_both.sql` | 완료 · 2026-11-27 · npm run sql | 학생 로그인 방식 '카카오·구글만'(social) → '둘 다'(both): 새 사이트 배포(2026-11-27)부터 임시로 예전처럼 이름 + 비밀번호로 들어오고, 들어온 뒤 카카오·구글을 연결해요. |
| `42_desk_8f.sql` | 완료 · 2026-11-27 · npm run sql | 불라방 현장 수령 장소 1층 데스크 → 8층 데스크: 자주 묻는 질문(faq_items) 문구만 바꿔요 (2026-11-26, 신청·납부 데이터는 그대로) |
| `46_exam_publish.sql` | 완료 · 2026-11-27 · npm run sql | 모의고사 회차별 '공개' 스위치(결과화면 가이드 2장): 회차 표(firsttoeic_exams)만 새로 만들어요. 여러 번 실행해도 안전해요. |
| `47_login_activity.sql` | 완료 · 2026-11-27 · npm run sql | 학생 명단용 기록: 카카오·구글 프로필 사진(login_links.photo_url)과 학생별 마지막 로그인·접속(student_profiles)에 빈 칸만 추가해요. 여러 번 실행해도 안전해요. |
| `48_notice_cohort_monthly_chat.sql` | 완료 · 2026-11-28 · npm run sql | 공지 '대상 수강 월'(site_notices.cohort, 비우면 모든 달) + 단톡방을 달마다 따로(지금 단톡방 = 11월 방 → chat_url:2026-11) |
| `49_special_guests.sql` | 완료 · 2026-11-28 · npm run sql | 비수강생 특강 신청(잠재 고객): 카카오·구글 계정 + 이름·휴대폰 + '벨라토익 소식 받을게요' 동의를 저장하는 표와, 특강 신청에 연결하는 칸을 추가해요. 여러 번 실행해도 안전해요. |
| `50_december_open_settings.sql` | 완료 · 2026-11-29 · npm run sql | 12월 개강 설정: 학생 로그인 방식 예약(12/1 0시부터 '구글·카카오만') + 현재 모집 기수 2026-12. 설정 2줄만 저장해요(지우는 내용 없음, 여러 번 실행해도 안전). |
| `51_faq_audience.sql` | 완료 · 2026-11-29 · npm run sql | FAQ 공개 범위: 질문마다 '공개(public)' / '수강생 전용(student)' 구분 칸 추가. 질문·답은 지우거나 바꾸지 않고 구분값만 넣어요(여러 번 실행해도 안전). |
| `52_special_rules.sql` | 완료 · 2026-11-29 · npm run sql | 특강마다 규칙 칸 추가: 보증금 여부(deposit_required) · 네이버 후기 필요(review_required) · 신청 오픈 시각(opens_at) + 후기 확인 기록 표(special_review_passes) |
| `53_lecture_class_day.sql` | 완료 · 2026-11-29 · npm run sql | 강의마다 '수업 날짜' 칸 추가(lectures.class_day): 격일반은 자기 회차(자기 수업일) 강의만 보고, 스티커판에서 날짜를 누르면 그날 강의가 나와요. |
| `54_notice_after_week1.sql` | 완료 · 2026-11-30 · npm run sql | 매달 반복 공지를 '개강 1주차 수업이 끝난 뒤'부터 띄우는 칸 추가(site_notices.repeat_after_week1) + 스터디 안내 공지 2개에 적용 |
| `55_homework_site_submit.sql` | 완료 · 2026-12-01 · npm run sql | 숙제 사이트 제출: 반별 숙제 글(homework_posts) + 숙제 사진 여러 장(homework.photos) + 비공개 보관함 homework |
| `56_homework_post_photos.sql` | 완료 · 2026-12-01 · npm run sql | 숙제 글에 사진 붙이기: homework_posts.photos (보관함 homework 안 '기수/_posts/…jpg' 경로 목록) |
| `57_day1_homework_and_receipt_retry.sql` | 완료 · 2026-12-01 · npm run sql | 12/1(DAY 1) 숙제 글 2개 올리기(시작반·문풀반, 이미 있으면 그대로 둠) + 수강증 카드가 아닌 화면을 올린 신청 1건에 '수강증 다시 올려 주세요' 표시 |
| `58_special_opens_day2.sql` | 완료 · 2026-12-01 · npm run sql | 특강 신청은 수업 2일차부터: 12/5 특강의 신청 오픈 시각을 12/2(수) 0시로 (오픈 시각이 비어 있을 때만) |
| `59_day2_start_homework.sql` | 완료 · 2026-12-02 · npm run sql | 12/2(DAY 2) 시작반 숙제 글 올리기 (이미 올린 글이 있으면 그대로 둬요) + 숙제 사진 제출 준비 확인 |
| `60_homework_feedback.sql` | 완료 · 2026-12-02 · npm run sql | 숙제 사진 코멘트(쌤이 사진의 한 지점을 눌러 남기는 피드백) 표 추가 + 12/2(DAY 2) 문풀반 숙제 글 올리기(이미 있으면 그대로) |
| `61_homework_review_stamp_reply.sql` | 완료 · 2026-12-02 · npm run sql | 숙제 검사 표시(검사한 시각 · '참 잘했어요' 도장) + 코멘트 답글(학생이 쌤 코멘트에 한 번 답하기) 칸 추가 |
| `62_settle_waiting_deposit.sql` | 완료 · 2026-12-02 · npm run sql | '신청서 없는 입금'에 남아 있던 3만 원 입금 1건을, 이미 납부 확인된 신청(입금자명을 '이름(아빠)'로 적은 학생)에 연결해 목록에서 빼기 |
| `63_student_admin_note.sql` | 완료 · 2026-12-02 · npm run sql | 학생 특이사항(쌤만 보는 메모) 칸 추가: student_profiles.admin_note (개인번호별 → 달이 바뀌어도 이어져요) |
| `64_homework_post_1203_start.sql` | 완료 · 2026-12-03 · npm run sql | 12/3(DAY 3) 시작반 숙제 글 올리기 (이미 올린 글이 있으면 그대로 둬요). 단어 테스트 답안 사진은 쌤이 [사진 붙이기]로 붙이면 '답안 보기' 버튼 안에 접혀서 보여요. |
| `65_homework_post_1203_solve.sql` | 완료 · 2026-12-03 · npm run sql | 12/3(DAY 3) 문풀반 숙제 글 올리기 (이미 있으면 그대로) + 시작반 12/3 글에서 LC 13p '사진 제출' 줄 빼기 (Vella: 13p 해석은 사진 제출 없음) |
| `66_start_homework_book_names.sql` | 완료 · 2026-12-03 · npm run sql | 시작반 숙제 글의 교재 위치 문구 바로잡기 (2026-12-03 Vella): 오답노트 = '개념집' 뒷편, 단어일기 = 'RC 교재' 뒷편 ('본 교재'라고 쓰지 않기). 글자만 바꾸는 UPDATE예요. |
| `67_voca_answers.sql` | 완료 · 2026-12-03 · npm run sql | 단어 테스트 답안 표 (시작반 VOCA Test 1~18): 숙제 글에 '단어일기 DAY n' 테스트가 나오면 그 번호 답안을 학생 숙제 칸에 자동으로 보여줘요. 답안 내용은 쌤 자료라 저장소에 올리지 않고 DB에만 넣어요. |
| `zz_voca_data.sql` | 완료 · 2026-12-03 · npm run sql | 시작반 VOCA Test 1~18 답안 넣기 (자료: 쌤 PPT). 이 파일은 저장소에 올리지 않아요 (실행 후 삭제). |
| `68_homework_requests.sql` | 완료 · 2026-12-04 · npm run sql | 12/4(DAY 4) 시작반 숙제 글 올리기(이미 있으면 그대로) + '풀이 듣고 싶은 문제' 표(homework_requests): 학생이 숙제 문제 번호를 눌러 보내면 쌤이 번호별 인원을 봐요. 지우는 것은 없어요. |
| `69_answer_url_start.sql` | 완료 · 2026-12-04 · npm run sql | 시작반 12월 답안 확인 링크(블로그 RC 답안 글) 넣기: 학생 숙제 칸에 [답안 확인] 버튼이 떠요. 설정 한 줄만 넣어요. |
| `70_homework_post_1204_solve.sql` | 완료 · 2026-12-04 · npm run sql | 12/4(DAY 4) 문풀반 숙제 글 올리기 (이미 올린 글이 있으면 그대로 둬요). Vella가 보낸 카페 글 그대로, '카페에 제출' 줄만 사이트 제출 문구로 바꿨고 줄 그어 지운 4번(해석집 DAY 1)은 뺐어요. |
| `71_study_board_url.sql` | 완료 · 2026-12-04 · npm run sql | 스터디 인증 게시판 주소가 비어 있어 스터디 공지의 [인증하러 가기] 버튼이 숨겨져 있었어요 → 10월 공지에 쓰던 카페 '문풀반 스터디 인증' 게시판 주소를 넣어요 (이미 값이 있으면 그대로). |
| `72_homework_post_1204_solve_edit.sql` | 완료 · 2026-12-04 · npm run sql | 12/4 문풀반 숙제 글 고치기 (2026-12-04 Vella): 순서를 1 문제집 숙제+2회독 → 2 TEST 21~23 3회독 → 3 TEST 24 풀고 스터디 → 4 단어일기로, TEST 24 아래 설명은 답안 안내 한 줄만. 글자만 바꾸는 UPDATE예요. |
| `73_study_proofs.sql` | 완료 · 2026-12-04 · npm run sql | 문풀반 스터디 인증란(study_proofs: 학생이 스터디 사진 + 막힌 문제 번호를 올려요, 카페 '스터디 인증' 게시판 대신) + 스터디 공지 문구 고치기('이번 달도' 빼기 · 카페 인증/숙제 댓글 → 사이트 스터디 인증) + [인증하러 가기] 주소를 사이트로. 지우는 것은 없어요. |
| `74_study_featured.sql` | 완료 · 2026-12-04 · npm run sql | 스터디 인증 사진 중 소개 화면(둘러보기 · YBM 서면센터)에 올린 것 기록: study_proofs.featured (학생 동의 + 쌤이 고른 사진의 사본 경로). 칸 하나 추가만 해요. |
| `75_study_members.sql` | 완료 · 2026-12-04 · npm run sql | 스터디 인증은 조장이 대표로 올려요 (2026-12-04 Vella): 함께한 조원 이름을 적는 칸 추가(study_proofs.members). 칸 하나 추가만 해요. |
| `76_study_notice_leader.sql` | 완료 · 2026-12-04 · npm run sql | 스터디 공지(현장용) 문구: 스터디 인증은 조장이 대표로 올려요 (2026-12-04 Vella). 글자만 바꾸는 UPDATE예요. |
| `77_special_live_only.sql` | 완료 · 2026-12-04 · npm run sql | 특강은 실시간으로만(다시 보기 없음): FAQ 답을 맞춰요. 여러 번 실행해도 안전해요. |
| `78_homework_post_1207_start.sql` | 완료 · 2026-12-07 · npm run sql | 12/7(DAY 5) 시작반 숙제 글 올리기 (이미 올린 글이 있으면 그대로 둬요). 지우는 것은 없어요. |
| `79_homework_post_1207_solve.sql` | 완료 · 2026-12-07 · npm run sql | 12/7(DAY 5) 문풀반 숙제 글 올리기 (이미 올린 글이 있으면 그대로 둬요). 지우는 것은 없어요. |
| `80_study_scope.sql` | 완료 · 2026-12-07 · npm run sql | 스터디 인증에 '스터디한 범위' 칸 추가 (2026-12-07 Vella: 어떤 범위를 어디까지 했는지 적기). 칸만 더해요 · 지우는 것 없음. |
| `81_study_self.sql` | 완료 · 2026-12-07 · npm run sql | 스터디 인증에 '셀프 스터디' 표시 추가 (2026-12-07 Vella: 조 스터디에 못 오는 학생은 셀프 스터디로 혼자 인증). 칸만 더해요 · 지우는 것 없음. |
| `82_study_notice_one_week.sql` | 완료 · 2026-12-07 · npm run sql | 스터디 안내 팝업은 1주일만 (2026-12-07 Vella): '4일차 수업 뒤부터' 뜨는 매달 반복 공지의 기간을 개강일부터 25일 → 11일로. 12월은 12/5(토)~12/11(금). 숫자만 바꾸는 UPDATE예요. |
| `83_homework_post_1208_start.sql` | 완료 · 2026-12-08 · npm run sql | 12/8(DAY 6) 시작반 숙제 글 올리기 (이미 올린 글이 있으면 그대로 둬요). 지우는 것은 없어요. |
| `84_homework_post_1208_dictation_line.sql` | 완료 · 2026-12-08 · npm run sql | 12/8 시작반 숙제 글의 받아쓰기 안내 한 줄을 '받아쓰기 방법: 단톡방 공지 영상 필수 시청!'으로 바꿔요. 지우는 것은 없어요. |
| `85_homework_post_1208_solve.sql` | 완료 · 2026-12-08 · npm run sql | 12/8(DAY 6) 문풀반 숙제 글 올리기 (이미 올린 글이 있으면 그대로 둬요). 지우는 것은 없어요. |
| `86_mission_chat.sql` | 완료 · 2026-12-08 · npm run sql | 첫 수업 미션에 '단톡방 들어가기'(1월 수업부터)를 넣기 위한 칸 추가. 지우는 것은 없어요. |
| `87_homework_post_1209_start.sql` | 완료 · 2026-12-09 · npm run sql | 12/9(DAY 7) 시작반 숙제 글 올리기 (이미 올린 글이 있으면 그대로 둬요). 지우는 것은 없어요. |
| `88_homework_post_1209_solve.sql` | 완료 · 2026-12-09 · npm run sql | 12/9(DAY 7) 문풀반 숙제 글 올리기 (이미 올린 글이 있으면 그대로 둬요). 지우는 것은 없어요. |
| `89_homework_post_1209_solve_fix.sql` | 완료 · 2026-12-09 · npm run sql | 12/9 문풀반 숙제 글의 해석집 항목을 고쳐요: 사진 제출 안내 줄을 빼고 '해석 완성하기 + 스터디'로. 글 한 개만 바뀌어요. |
| `90_homework_post_1210_start.sql` | 완료 · 2026-12-10 · npm run sql | 12/10(DAY 8) 시작반 숙제 글 올리기 (이미 올린 글이 있으면 그대로 둬요). 지우는 것은 없어요. |
| `91_homework_post_1210_solve.sql` | 완료 · 2026-12-10 · npm run sql | 12/10(DAY 8) 문풀반 숙제 글 올리기 (이미 올린 글이 있으면 그대로 둬요) + 시작반 글에서 능수동태 답안 4줄 빼기(Vella 요청). 글을 고치는 것뿐이고 지우는 행은 없어요. |
| `92_homework_post_1210_fix.sql` | 완료 · 2026-12-10 · npm run sql | 12/10 숙제 글 두 곳 고치기(Vella 요청): 문풀반 해석집 항목은 사진 제출 문구를 빼고 '+ 스터디', 시작반 능수동태 항목에 '101-120번 풀기' 줄을 넣어 풀이 요청 번호 칩이 나오게. 글만 고치고 지우는 행은 없어요. |
| `93_special_1218.sql` | 완료 · 2026-12-14 · npm run sql | 12월 2회차 특강(적중 모의고사 + 풀이) 날짜를 12/19(토) → 12/18(금)로 바꿔요(Vella 요청). 날짜만 고치고 지우는 것은 없어요. 신청 규칙(후기 필요 · 12/14 0시 오픈)과 시간(10:00~)은 그대로, 마감은 비어 있어 전날(12/17) 17:00이 돼요. |
| `94_slot_afternoon.sql` | 완료 · 2026-12-14 · npm run sql | 방학 시간표(1~2월 3타임)용 '오후반(af)' 시간대를 받을 수 있게 해요. 신청(applications.slot)과 강의(lectures.slot)의 '오전/저녁만' 규칙을 '오전/오후/저녁'으로 바꿔요. 데이터는 지우거나 바꾸지 않아요. |
| `95_timetable_2027_01.sql` | 완료 · 2026-12-14 · npm run sql | 1월(2027-01) 일정표 저장: 1/4(월) 개강 ~ 1/28(목) 종강 16회(월수반 1/4부터 · 화목반 1/5부터 각 8회), 공휴일 1/1 신정, 특강 초안 2개(1/9 PART 5-6 맛보기 특강 · 1/23 적중 모의고사 + 풀이). [일정표 저장] 버튼과 같은 값이에요(Vella 요청). 지우는 것은 없어요. |
| `96_homework_post_1214_start.sql` | 완료 · 2026-12-14 · npm run sql | 12/14(DAY 9) 시작반 숙제 글 올리기 (이미 올린 글이 있으면 그대로 둬요). 지우는 것은 없어요. |
| `97_homework_post_1214_solve.sql` | 완료 · 2026-12-14 · npm run sql | 12/14(DAY 9) 문풀반 숙제 글 올리기 (이미 올린 글이 있으면 그대로 둬요). 지우는 것은 없어요. |
| `98_homework_post_1214_solve_fill.sql` | 완료 · 2026-12-14 · npm run sql | 12/14(DAY 9) 문풀반 숙제 글 채우기: 관리 화면에서 시작반 글을 저장할 때 문풀반 칸이 빈 글로 함께 저장돼 SQL 97이 건너뛰었어요. 빈 글일 때만 채워요(이미 글이 있으면 그대로). 지우는 것은 없어요. |
| `99_homework_post_1214_solve_fix.sql` | 완료 · 2026-12-14 · npm run sql | 12/14 문풀반 숙제 글 고치기(Vella 요청): 해석집 항목은 사진 제출 문구를 빼고 '+ 스터디'. 글만 고치고 지우는 행은 없어요. |
| `100_mission_monthly.sql` | 완료 · 2026-12-14 · npm run sql | 첫 수업 미션: 매달 새로 하는 소개(intro_cohort = 소개를 저장한 달) + '벨라토익을 어떻게 알고 왔나요'(heard_from) 칸 추가. 칸만 더하고 지우는 것은 없어요. |
| `101_lead_notes.sql` | 완료 · 2026-12-14 · npm run sql | 관리 [운영] 잠재 고객 관리: 사람(카카오·구글 계정 번호)마다 상태(연락 전·연락함·등록함·관심 없음)와 쌤 메모를 적는 표를 새로 만들어요. 지우는 것은 없어요. |
| `102_homework_post_1215_start.sql` | 완료 · 2026-12-15 · npm run sql | 12/15(DAY 10) 시작반 숙제 글 올리기 (이미 글이 있으면 그대로, 빈 글이면 채워요). 지우는 것은 없어요. |
| `103_homework_post_1215_solve.sql` | 완료 · 2026-12-15 · npm run sql | 12/15(DAY 10) 문풀반 숙제 글 올리기 (이미 글이 있으면 그대로, 빈 글이면 채워요). 지우는 것은 없어요. |
| `104_homework_post_1215_start_fix.sql` | 완료 · 2026-12-15 · npm run sql | 12/15(DAY 10) 시작반 숙제 글 바꾸기: Vella가 화면을 잘못 보내서 SQL 102로 올린 글을 새로 보낸 글로 바꿔요. 글만 고치고 지우는 행은 없어요. |
| `105_homework_post_1215_solve_fix.sql` | 완료 · 2026-12-15 · npm run sql | 12/15(DAY 10) 문풀반 숙제 글 바꾸기: Vella가 화면을 잘못 보내서 SQL 103으로 올린 글을 새로 보낸 글로 바꿔요. 글만 고치고 지우는 행은 없어요. |
| `106_review_capture.sql` | 완료 · 2026-12-15 · npm run sql | 특강 후기 캡처를 쌤이 볼 수 있게: 후기 확인 기록에 사진 경로 칸(image_path)을 더해요. 사진은 비공개 보관함에 두고 특강 3일 뒤 자동으로 지워요. 칸만 더하고 지우는 것은 없어요. |
| `107_special_replay.sql` | 완료 · 2026-12-15 · npm run sql | 특강마다 '다시 보기 마감일'(replay_until) 칸을 더하고, 12/18 특강만 1/3(1월 개강 전날)까지 신청자(현장·불라방)가 자료·녹화본을 볼 수 있게 열어요(Vella 요청). 칸을 더하고 1행만 고쳐요. 지우는 것은 없어요. |
| `108_special_replay_1224.sql` | 완료 · 2026-12-15 · npm run sql | 12/18 특강 다시 보기 마감일을 1/3 → 12/24(12월 종강일)로 바꿔요(Vella: 녹화본은 종강일까지만). 1행만 고치고 지우는 것은 없어요. |
| `109_class_files.sql` | 완료 · 2026-12-16 · npm run sql | 자료실 자료(class_files): 쌤이 올리는 자료의 제목 + 구글 드라이브 링크를 수강 월·반별로 저장해요. 그 달 납부 완료 수강생에게만 열려요. 새 표만 만들고 지우는 것은 없어요. |
| `110_cross_requests.sql` | 완료 · 2026-12-16 · npm run sql | 교차수강 신청(cross_requests): 방학 달 현장 학생이 '○월 ○일은 다른 시간대로 들을게요'를 하루씩 신청해요(자리 있으면 바로 확정). 새 표만 만들고 지우는 것은 없어요. |
| `111_homework_audio.sql` | 완료 · 2026-12-16 · npm run sql | 녹음 숙제 (2026-12-16 Vella): 숙제 기록에 녹음 파일 경로·길이·시각 + '아직 덜 낸 것'(pending: audio = 사진만 냄 · photo = 녹음만 냄). 녹음 숙제가 있는 날은 사진 + 녹음 둘 다 내야 별. |
| `112_homework_post_1216_start.sql` | 완료 · 2026-12-16 · npm run sql | 12/16(DAY 11) 시작반 숙제 글 올리기 (이미 글이 있으면 그대로, 빈 글이면 채워요). 지우는 것은 없어요. |
| `113_homework_post_1216_solve.sql` | 완료 · 2026-12-16 · npm run sql | 12/16(DAY 11) 문풀반 숙제 글 올리기 (이미 글이 있으면 그대로, 빈 글이면 채워요). 지우는 것은 없어요. |
| `114_homework_audios.sql` | 완료 · 2026-12-16 · npm run sql | 녹음 숙제를 1~4번으로 나눠 제출 (2026-12-16 Vella: 녹음은 총 4개 · 녹음마다 30초 이상): homework.audios = [{n, path, secs, at}] 목록. 먼저 한 파일로 낸 녹음(audio_path)은 그대로 두고 '다 낸 것'으로 봐요. |
| `115_homework_post_1216_rec4.sql` | 완료 · 2026-12-16 · npm run sql | 12/16 숙제 글(시작반·문풀반)의 녹음 안내 줄을 '1번~4번으로 나눠 · 녹음마다 30초 이상'으로 고쳐요 (2026-12-16 Vella: 녹음은 총 4개 · 나눠서 제출). 그 한 줄만 바꾸고 지우는 행은 없어요. |
| `116_file_uploads.sql` | 완료 · 2026-12-16 · npm run sql | 자료실 자료 · LC 음원을 구글 드라이브 링크 대신 사이트 비공개 보관함(lc-audio)에 직접 올려요 (2026-12-16 Vella: 외부인은 자료를 절대 볼 수 없게). 칸만 더하고 지우는 것은 없어요. |
| `117_lc_audio_bucket_types.sql` | 완료 · 2026-12-16 · npm run sql | 보관함 lc-audio가 예전 설정대로 zip 파일만 받아서 pdf·mp3 등이 안 올라갔어요 → 파일 종류 제한을 풀어요(종류 검사는 사이트가 확장자로 해요 · 비공개 그대로). 설정 한 줄만 바꿔요. |
| `118_homework_post_1217_solve.sql` | 완료 · 2026-12-17 · npm run sql | 12/17(DAY 12) 문풀반 숙제 글 올리기 (이미 글이 있으면 그대로, 빈 글이면 채워요). 지우는 것은 없어요. |
| `119_homework_post_1217_start.sql` | 완료 · 2026-12-17 · npm run sql | 12/17(DAY 12) 시작반 숙제 글 올리기 (이미 글이 있으면 그대로, 빈 글이면 채워요). 지우는 것은 없어요. |
| `120_recording_20_seconds.sql` | 완료 · 2026-12-17 · npm run sql | 녹음 숙제 최소 길이 30초 → 20초 (2026-12-17 Vella): 이미 올린 12월 숙제 글의 '녹음마다 30초 이상' 문구만 20초로 바꿔요. 지우는 것은 없어요. |
| `121_pickup_repick.sql` | 완료 · 2026-12-17 · npm run sql | 박하영 학생(1월 불라방 · 데스크 수령)만 교재 수령 날짜를 다시 고르게 열어요 (2026-12-17 Vella: 12/18을 골랐는데 1월 교재는 12/28부터). 지우는 것은 없어요. |
| `122_special_1218_deadline.sql` | 완료 · 2026-12-17 · npm run sql | 12/18 특강(적중 모의고사 + 풀이) 신청 마감을 10분 늦춰요: 12/17 17:00 → 17:10 (2026-12-17 Vella). 지우는 것은 없어요. |
| `123_special_late_one_student.sql` | 완료 · 2026-12-17 · npm run sql | 12/18 특강: 최지원 학생만 마감 뒤에도 신청할 수 있게 열어요 (2026-12-17 Vella · 다른 학생은 17:10 마감 그대로). 지우는 것은 없어요. |
| `124_special_late_close.sql` | 완료 · 2026-12-17 · npm run sql | 12/18 특강: 최지원 학생 신청이 들어와서 '한 학생만 늦게 신청' 예외를 닫아요 (2026-12-17 Vella). 값만 비워요. |
| `125_publish_mock_2026_12_1.sql` | 완료 · 2026-12-18 · npm run sql | 모의고사 '2026-12 1회차 Vella Toeic Vol.1' 공개 (2026-12-18 Vella: 지금 바로 공개). 학생 화면에 점수가 보여요. 지우는 것은 없어요. |
| `126_mock_auto_publish.sql` | 완료 · 2026-12-18 · npm run sql | 모의고사 회차는 받는 즉시 공개 (2026-12-18 Vella: 누르지 않아도 학생이 바로 보게). 새 회차의 기본값만 바꿔요 · 이미 있는 회차는 그대로 · 지우는 것은 없어요. |
| `127_homework_post_1221_start.sql` | 완료 · 2026-12-21 · npm run sql | 12/21(DAY 13) 시작반 숙제 글 올리기 (이미 글이 있으면 그대로, 빈 글이면 채워요). 지우는 것은 없어요. |
| `128_homework_post_1221_solve.sql` | 완료 · 2026-12-21 · npm run sql | 12/21(DAY 13) 문풀반 숙제 글 올리기 (이미 글이 있으면 그대로, 빈 글이면 채워요). 지우는 것은 없어요. |
| `zz_answer_set_prep2.sql` | 완료 · 2026-12-21 · npm run sql | 전치사 2 답안 표(20개)를 DB에 넣기 (쌤 자료라 이 파일은 실행 뒤 지워요 · 지우는 것은 없어요) |
| `129_homework_post_1221_answer_line.sql` | 완료 · 2026-12-21 · npm run sql | 12/21 시작반 숙제 글의 '전치사 2 빈칸 채우고 채점' 항목 아래에 '[전치사 2 답안]' 줄 넣기 → 학생 숙제 칸에 [전치사 2 답안 보기] 버튼. 이미 있으면 그대로. 지우는 것은 없어요. |
| `130_answer_set_prep2_numbers.sql` | 완료 · 2026-12-21 · npm run sql | 전치사 2 답안 표의 번호를 1~20으로 차례대로 (2026-12-21 Vella: 16~25가 아니라 11~20번). 내용은 그대로, 번호만 바꿔요. 지우는 것은 없어요. |
| `zz_answer_set_conj.sql` | 완료 · 2026-12-22 · npm run sql | 전치사-접속부사 답안 표(19개)를 DB에 넣기 (쌤 자료라 이 파일은 실행 뒤 지워요 · 지우는 것은 없어요) |
| `131_homework_post_1222_start.sql` | 완료 · 2026-12-22 · npm run sql | 12/22(DAY 14) 시작반 숙제 글 올리기 (이미 글이 있으면 그대로, 빈 글이면 채워요). 지우는 것은 없어요. |
| `132_homework_post_1222_solve.sql` | 완료 · 2026-12-22 · npm run sql | 12/22(DAY 14) 문풀반 숙제 글 올리기 (이미 글이 있으면 그대로, 빈 글이면 채워요). 지우는 것은 없어요. |
| `133_homework_post_1222_start_fix.sql` | 완료 · 2026-12-22 · npm run sql | 12/22(DAY 14) 시작반 숙제 글을 Vella가 다시 보낸 화면으로 바꾸기 (먼저 올린 글은 다른 화면이었어요). 글만 바꿔요 · 지우는 것은 없어요. |
| `134_faq_parcel_bulk.sql` | 완료 · 2026-12-22 · npm run sql | FAQ '불라방 교재 택배는 언제 수령 가능한가요?' 답 고치기 (2026-12-22 Vella: 개강일 전 일괄 발송 · 최종 발송일 이후 등록은 당일/익일 발송). 글만 바꿔요 · 지우는 것은 없어요. |
| `135_app_secrets.sql` | 완료 · 2026-12-22 · npm run sql | 유튜브 방송 자동 연결용 저장 표 (2026-12-22 Vella: 방송을 켜면 사이트가 링크를 자동으로 올리기). 새 표만 만들어요 · 지우는 것은 없어요. |
| `136_push.sql` | 완료 · 2026-12-22 · npm run sql | 알림(웹 푸시) 저장 표 (2026-12-22 Vella: 방송이 켜지면 알림 · 쌤이 전체/반/특정 학생에게 알림 보내기 · 학생은 '내 정보'에서 켜고 끄기). 새 표만 만들어요 · 지우는 것은 없어요. |
| `137_homework_post_1223_start.sql` | 완료 · 2026-12-23 · npm run sql | 12/23(DAY 15) 시작반 숙제 글 올리기 (이미 글이 있으면 그대로, 빈 글이면 채워요). 지우는 것은 없어요. |
| `138_homework_post_1223_solve.sql` | 완료 · 2026-12-23 · npm run sql | 12/23(DAY 15) 문풀반 숙제 글 올리기 (이미 글이 있으면 그대로, 빈 글이면 채워요). 지우는 것은 없어요. |
| `139_homework_post_1223_solve_fix.sql` | 완료 · 2026-12-23 · npm run sql | 12/23 문풀반 숙제 글 고치기: 해석집 DAY 10 → DAY 11, 문제집 ~74p '(3문)' → '(part 5-6 16분)'. 글만 바꿔요 · 지우는 것은 없어요. |
| `140_view_extended.sql` | 완료 · 2026-12-24 · npm run sql | 강의 열람 연장권: 학생별 열람 마감일(applications.view_extended_until) + 12월 연장권 14명 1/21까지 |
| `141_audio_extend_pass.sql` | 완료 · 2026-12-26 · npm run sql | 연장권 14명: LC 음원도 강의 연장 날짜(1/21)까지 (2026-12-26 Vella: 음원·자료도 연장) |
| `142_desk_1f.sql` | 완료 · 2026-12-28 · npm run sql | 교재 데스크 수령 장소 8층 데스크 → 1층 데스크: 자주 묻는 질문(faq_items) 문구만 바꿔요 (2026-12-28, 신청·납부 데이터는 그대로) |
| `143_old_book_2027_01.sql` | 완료 · 2026-12-28 · npm run sql | 1월 이전 버전 문풀반 RC 교재를 받은 학생 표시(이유희 · 강효영). 이 학생에게만 이전 교재 단어 테스트 답안 버튼이 보여요. 이미 값이 있으면 그대로 · 지우는 것은 없어요. |
| `144_book_discount.sql` | 완료 · 2026-12-30 · npm run sql | 교재비 할인(후기 이벤트): 신청서에 할인 금액 칸을 더해요. amount는 할인된 최종 금액, discount는 깎아 준 금액(없으면 0). 지우는 것은 없어요. |
| `zz_slot.sql` | 완료 · 2026-12-30 · npm run sql | 1월 불라방 시작반 종합 학생 1명 수강 시간 오전 → 저녁 (학원 명단 · 학생 확인, 2026-12-30) |
| `zz_promo.sql` | 완료 · 2026-12-30 · npm run sql | 후기 이벤트 교재비 할인 명단 저장 (1월 시작반 · 5,000원 · 2명, 이름은 DB에만) |
| `zz_watch.sql` | 완료 · 2026-12-30 · npm run sql | 따로 확인할 학생 1명 적기 (1월 · 첫 주 저녁반 희망, 이름은 DB에만) |
| `zz_notes.sql` | 완료 · 2026-12-30 · npm run sql | 특이사항 적기: 이전 교재 받은 2명 · 후기 할인 2명은 확인 명단에 (이름은 DB에만) |
| `145_login_devices.sql` | 완료 · 2026-12-30 · npm run sql | 한 계정을 몇 대에서 쓰는지 적는 표(login_devices)를 새로 만들고, 수강증 글자 읽기 한 달 상한을 400장에서 700장으로 올려요(1월 신청이 몰릴 때 대비). 지우는 것은 없어요. |
| `146_device_logout.sql` | 완료 · 2026-12-30 · npm run sql | 한 계정을 3대 이상에서 쓰면 오래된 기기를 로그아웃시키는 표시 칸(login_devices.revoked_at)을 더해요. 지우는 것은 없어요. |
| `147_receipts_notice_room.sql` | 완료 · 2026-12-31 · npm run sql | 강의실 칸이 '별도공지'라 확인 필요로 간 1월 현장 수강증 3건: 이름·반·시간이 신청과 같아 확인됨으로 (2026-12-31 Vella 확인) |
| `148_faq_cross.sql` | 완료 · 2026-12-31 · npm run sql | 자주 묻는 질문: '오전반인데 저녁반 강의도 볼 수 있나요?' → 신청한 시간대 외 수강은 교차수강한 날에 가능 (2026-12-31 Vella) |

> 2026-11-13 새 Supabase 프로젝트(서울)로 이사: `scripts/migrate-db.mjs --run`으로 옛 DB의 public 구조·데이터·권한·RLS·보관함 설정을 그대로 복사했어요. 위 기록(1~32)은 새 DB에도 그대로 들어 있어요.
> `33_speed_cleanup.sql`: 옛 DB 확인 결과 ①인덱스 4개만 들어 있고 ②10월 이전 정리는 실행되지 않은 상태로 이사됐어요(완료로 기록하지 않음). 정리는 `35_october_cleanup.sql`로 따로 해요.

## 기록 갱신 규칙

- `npm run sql` 실행에 성공했거나 Vella가 직접 실행을 확인한 파일만 완료로 기록해요. 자동 기록의 내용 칸은 필요하면 쉬운 말로 다듬어요.
- 실행본이 저장소 파일과 다르면, 저장소 파일을 실제 실행한 내용과 일치시킨 뒤 기록해요.
- SQL 파일을 새로 추가할 때 기존 실행 여부를 추정하지 말고 Vella에게 확인해요.