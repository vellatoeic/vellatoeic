// 다녀온 건물 기억 (이 기기에만 · 지도에서 'n/8곳 방문'과 이름표 색)
export const VISITED = "vella-tour-visited";
export function readVisited(): string[] {
  try { const v = JSON.parse(localStorage.getItem(VISITED) ?? "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; } catch { return []; }
}
export function markVisited(id: string) {
  try { const v = readVisited(); if (!v.includes(id)) localStorage.setItem(VISITED, JSON.stringify([...v, id])); } catch { /* 저장이 안 돼도 화면은 그대로 */ }
}
