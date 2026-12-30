import "server-only";
import { getStudentProfiles, listAppsByName, listLoginLinks, type Application } from "./db";
import { isActive } from "./access";
import { splitAccounts } from "./socialLogin";
import type { Provider } from "./socialLogin";

// 내 신청과 이름 · 휴대폰 번호가 모두 같은, 다른 계정의 신청 → 그 계정의 로그인 방법 (없으면 빈 목록)
export async function otherAccount(mine: Application[]): Promise<Provider[]> {
  const name = mine[0]?.name;
  if (!name || !mine.some((a) => a.account_id)) return [];
  const same = (await listAppsByName(name)).filter(isActive);
  if (!same.some((a) => a.account_id && !mine.some((m) => m.account_id === a.account_id))) return [];
  const profiles = new Map((await getStudentProfiles(same.map((a) => a.student_no ?? ""))).map((p) => [p.student_no, p.phone]));
  const phones = (a: Pick<Application, "phone" | "student_no">) => [a.phone, profiles.get(a.student_no ?? "")];
  const ids = splitAccounts(mine, same, phones);
  return ids.length ? [...new Set((await listLoginLinks(ids)).map((l) => l.provider as Provider))] : [];
}
