// 다녀온 건물 기억 (이 기기에만 · 지도에서 'n/8곳 방문'과 건물 색)
export const VISITED = "vella-tour-visited";
export function readVisited(): string[] {
  try { const v = JSON.parse(localStorage.getItem(VISITED) ?? "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; } catch { return []; }
}
export function markVisited(id: string) {
  try { const v = readVisited(); if (!v.includes(id)) localStorage.setItem(VISITED, JSON.stringify([...v, id])); } catch { /* 저장이 안 돼도 화면은 그대로 */ }
}

// 새로 들어오면 처음부터 (2026-12-08 Vella: 다 눌렀어도 새로고침해서 새로 들어오면 다시 색 없는 지도부터)
// 지도와 건물 화면이 열릴 때 맨 먼저 불러요. 한 번 열린 화면 안에서 지도 ↔ 건물을 오가는 동안에는 한 번만 판단해요(entered).
// - 지도를 새로고침하거나 주소 · 링크로 새로 들어옴, 첫 화면 등 다른 화면에서 [둘러보기]로 들어옴 → 기록을 지워요
// - 건물에 들어갔다 뒤로가기 · [지도로 돌아가기], 바깥 링크를 보고 뒤로가기로 돌아옴, 건물 화면에서 새로고침 → 그대로 둬요
let entered = false;
export function enterTour() {
  if (entered) return;
  entered = true;
  try {
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    const landed = nav ? new URL(nav.name).pathname : "";
    const keep = landed.startsWith("/tour") && (nav?.type === "back_forward" || (nav?.type === "reload" && landed !== "/tour"));
    if (!keep) localStorage.removeItem(VISITED);
  } catch { /* 판단이 안 되면 그대로 둬요 */ }
}
