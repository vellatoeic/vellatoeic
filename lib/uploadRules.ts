// 직접 올리는 파일 규칙 (SQL 116). 관리 화면(브라우저)에서도 쓰니 서버 전용 코드를 불러오지 않아요.
export const UPLOAD_MAX = 200 * 1024 * 1024; // 파일 하나 200MB (보관함 lc-audio 한도와 같게)
export const UPLOAD_EXTS = ["pdf", "zip", "mp3", "m4a", "wav", "hwp", "hwpx", "docx", "pptx", "xlsx", "jpg", "jpeg", "png", "txt"];
export const extOf = (name: string) => (/\.([A-Za-z0-9]{1,5})$/.exec(name.trim())?.[1] ?? "").toLowerCase();
export const uploadOk = (name: string, size: number) => UPLOAD_EXTS.includes(extOf(name)) && size > 0 && size <= UPLOAD_MAX;
// 내려받을 때 파일 이름: 제목 + 원래 확장자 (제목에 이미 확장자가 있으면 그대로) · 경로에 못 쓰는 글자는 빼요
export const downloadName = (title: string, fileName?: string | null) => { const t = title.replace(/[\\/:*?"<>|\n\r]/g, " ").trim() || "자료"; const e = extOf(fileName ?? ""); return !e || extOf(t) === e ? t : `${t}.${e}`; };
export const sizeLabel = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(n >= 100 * 1024 * 1024 ? 0 : 1)}MB` : `${n > 0 ? Math.max(1, Math.round(n / 1024)) : 0}KB`);
// 보관함 경로: 종류/기수/무작위.확장자 — 이름을 추측할 수 없게 (원래 파일 이름은 DB에만)
export type UploadKind = "files" | "audio" | "special"; // special = 특강 자료 (가운데 칸은 기수 대신 특강 id)
export const uploadPath = (kind: UploadKind, cohort: string, ext: string, rand: string) => `${kind}/${cohort}/${rand}.${ext}`;
export const uploadPathOk = (kind: UploadKind, cohort: string, path: string) => new RegExp(`^${kind}/${cohort}/[a-z0-9-]{20,}\\.[a-z0-9]{1,5}$`).test(path);
// 특강 자료 중 사이트 비공개 보관함(lc-audio)에 직접 올린 것 (2026-12-17) — 예전 보관함 파일·드라이브 링크와 구분
export const isSpecialUpload = (path?: string | null) => !!path && /^special\/[0-9a-f-]{36}\/[a-z0-9-]{20,}\.[a-z0-9]{1,5}$/.test(path);
