import { Fragment } from "react";
import Icon from "./Icon";
import { EMOJI_RE, iconForEmoji } from "@/lib/emojiIcon";

// 글 속 기본 이모티콘을 사이트 아이콘으로 바꿔 보여줘요 (공지·FAQ·특강 안내처럼 관리 화면에서 쓴 글).
// 매칭이 없는 이모티콘은 빼요. 크기는 기본으로 글자 크기(1.15em)에 맞춰요.
// 줄바꿈 (2026-12-04 Vella): 괄호로 감싼 말 '(+ 수업 내 공지 확인!)'은 중간에서 끊기지 않고 통째로 다음 줄로 내려가요.
// 한 줄에 다 안 들어갈 만큼 길면(40자 넘음) 묶지 않아요. 낱말 중간에서 끊지 않는 규칙은 globals.css body에 있어요.
const PAREN = /(\([^()\n]{2,40}\))/;
function keepParens(text: string, key: string): React.ReactNode[] {
  return text.split(PAREN).map((part, i) => (i % 2 === 1 ? <span key={`${key}-${i}`} className="keep-line">{part}</span> : part));
}

export default function IconText({ text, size = "1.15em" }: { text: string; size?: number | string }) {
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(EMOJI_RE)) {
    const i = m.index ?? 0;
    if (i > last) parts.push(...keepParens(text.slice(last, i), `t${i}`));
    const name = iconForEmoji(m[0]);
    if (name === "keep") parts.push(m[0]);
    else if (name) parts.push(<Icon key={i} name={name} size={size} />);
    last = i + m[0].length;
  }
  if (last === 0) return <>{keepParens(text, "t")}</>;
  if (last < text.length) parts.push(...keepParens(text.slice(last), "tail"));
  return <>{parts.map((p, i) => <Fragment key={i}>{p}</Fragment>)}</>;
}
