// 날짜 묶어 쓰기: 연달아 있는 날은 '1/4~1/7', 떨어진 날은 쉼표로 (2026-12-30 Vella)
export function dayRanges(days: string[], label: (d: string) => string = (d) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`): string {
  const at = (d: string) => Date.parse(`${d}T00:00:00Z`);
  const groups: string[][] = [];
  for (const d of [...new Set(days)].sort()) {
    const g = groups.at(-1);
    if (g && at(d) - at(g.at(-1)!) === 86400000) g.push(d); else groups.push([d]);
  }
  return groups.map((g) => (g.length > 1 ? `${label(g[0])}~${label(g.at(-1)!)}` : label(g[0]))).join(", ");
}
