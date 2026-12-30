import StudentTabBar from "@/components/StudentTabBar";
import StudentLoginForm from "./StudentLoginForm";
import { deviceLoggedOut } from "@/lib/auth";
import { loginSetup } from "@/lib/socialServer";

// 강의실·출석·미션·밀린 테스트·머리 [로그인] 공통 로그인 상자: 관리 [기본 설정]의 로그인 방식에 맞춰 버튼·칸을 보여줘요
// socialNote: 구글·카카오만 방식일 때 note 대신 쓰는 문구 (note에 '비밀번호'가 들어 있으면 이걸로 바꿔요)
export default async function StudentLogin({ next, note, socialNote, title, error }: { next?: string; note?: string; socialNote?: string; title?: string; error?: string }) {
  const { providers, pin } = await loginSetup();
  const text = pin || !note?.includes("비밀번호") ? note : socialNote;
  const out = await deviceLoggedOut(); // 다른 기기에서 로그아웃시킨 기기
  return <>{out && <p className="note mx-auto mt-6 max-w-md text-center"><b>다른 기기에서 로그인해서 로그아웃됐어요.</b><br />한 계정은 2대까지 쓸 수 있어요.</p>}<StudentLoginForm next={next} note={text} providers={providers} pin={pin} title={title} error={error} /><StudentTabBar appOnly /></>;
}
