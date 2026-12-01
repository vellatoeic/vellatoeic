// 그 달 벨라토익 단톡방 카드 (강의실·학생 대시보드 공통, 규칙은 lib/preCourse.ts chatRoomFor)
// 단톡방은 달마다 새로 열어요(2026-11-28 Vella): 학생은 자기 수강 달 방만, 그 반 개강 전날부터 그 달 열람 마감일까지.
import Icon from "@/components/Icon";
import { dayLabelKo } from "@/lib/viewWindow";
import type { ChatRoom } from "@/lib/preCourse";
import ChatRoomOpen from "./ChatRoomOpen";

export default function ChatRoomCard({ chat }: { chat: ChatRoom }) {
  if (!chat) return null;
  const month = Number(chat.cohort.slice(5, 7));
  // 들어갈 수 있는 상태: 한 번 들어가면 카드가 사라져요 (components/ChatRoomOpen.tsx)
  if (chat.state === "open") return <ChatRoomOpen cohort={chat.cohort} month={month} url={chat.url} code={chat.code} />;
  return (
    <div className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 px-4 py-3 text-slate-500">
      <Icon name="chat" size={24} />
      <span className="text-sm">
        <b className="font-jua text-base text-slate-600">{month}월 벨라토익 단톡방</b> · {chat.state === "soon" ? `${dayLabelKo(chat.opensOn)}부터 여기서 들어갈 수 있어요` : "링크가 곧 여기에 올라와요"}
      </span>
    </div>
  );
}
