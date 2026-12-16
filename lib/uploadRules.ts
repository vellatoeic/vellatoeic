// 직접 올리는 파일 규칙 (SQL 116). 관리 화면(브라우저)에서도 쓰니 서버 전용 코드를 불러오지 않아요.
export const UPLOAD_MAX = 200 * 1024 * 1024; // 파일 하나 200MB (보관함 lc-audio 한도와 같게)
export const UPLOAD_EXTS = ["pdf", "zip", "mp3", "m4a", "wav", "hwp", "hwpx", "docx", "pptx", "xlsx", "jpg", "jpeg", "png", "txt"];
export const extOf = (name: string) => (/\.([A-Za-z0-9]{1,5})$/.exec(name.trim())?.[1] ?? "").toLowerCase();
export const uploadOk = (name: string, size: number) => UPLOAD_EXTS.includes(extOf(name)) && size > 0 && size <= UPLOAD_MAX;
// 내려받을 때 파일 이름: 제목 + 원래 확장자 (제목에 이미 확장자가 있으면 그대로) · 경로에 못 쓰는 글자는 빼요
export const downloadName = (title: string, fileName?: string | null) => { const t = title.replace(/[\\/:*?"<>|\n\r]/g, " ").trim() || "자료"; const e = extOf(fileName ?? ""); return !e || extOf(t) === e ? t : `${t}.${e}`; };
export const sizeLabel = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(n >= 100 * 1024 * 1024 ? 0 : 1)}MB` : `${n > 0 ? Math.max(1, Math.round(n / 1024)) : 0}KB`);
// 보관함 경로: 종류/기수/무작위.확장자 — 이름을 추측할 수 없게 (원래 파일 이름은 DB에만)
export const uploadPath = (kind: "files" | "audio", cohort: string, ext: string, rand: string) => `${kind}/${cohort}/${rand}.${ext}`;
export const uploadPathOk = (kind: "files" | "audio", cohort: string, path: string) => new RegExp(`^${kind}/${cohort}/[a-z0-9-]{20,}\\.[a-z0-9]{1,5}$`).test(path);
