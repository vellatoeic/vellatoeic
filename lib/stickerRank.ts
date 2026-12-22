// ── 스티커 순위 (관리 [출석·숙제] 선물 상자 맨 위 가로 막대, DB 없이 계산) ──
// 스티커 수 = 출석 스티커 + 숙제 별. 같은 개수는 같은 등수(공동), 등수는 1·2·3…으로 이어져요.
// 스티커가 0개인 학생은 순위에 넣지 않아요.
// att = 출석 스티커 수, hw = 숙제 별 수 (같은 등수라도 학생마다 나눠서 보여줘요)
export type RankEntry = { id: string; name: string; score: number; note?: string; att?: number; hw?: number };
export type RankGroup = { rank: number; score: number; people: RankEntry[] };

export function stickerRanks(entries: RankEntry[], top = 5): RankGroup[] {
  const groups: RankGroup[] = [];
  const sorted = entries.filter((e) => e.score > 0).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, "ko"));
  for (const e of sorted) {
    const last = groups.at(-1);
    if (last && last.score === e.score) last.people.push(e);
    else if (groups.length < top) groups.push({ rank: groups.length + 1, score: e.score, people: [e] });
    else break;
  }
  return groups;
}

// 막대 길이(%): 가장 많이 모을 수 있는 개수 기준. 너무 짧으면 숫자가 안 보여서 최소 8%
export const barPercent = (score: number, full: number) => (full <= 0 ? 0 : Math.max(8, Math.min(100, Math.round((score / full) * 100))));
