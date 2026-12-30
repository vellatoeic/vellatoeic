import { isViewOnly } from "@/lib/auth";
import type { Application } from "@/lib/db";
import { safe } from "@/lib/safe";
import { otherAccount } from "@/lib/sameStudent";
import { loginSetup } from "@/lib/socialServer";
import MergePopup from "./MergePopup";

// 같은 학생이 카카오·구글 두 계정으로 따로 신청했을 때 (이름 + 휴대폰 번호가 같은 다른 계정의 신청이 있음, 2026-12-30 Vella):
// 그 계정으로 한 번 로그인하면 자동으로 하나로 합쳐요 (lib/socialServer.ts merge). 이름만 같으면 동명이인일 수 있어 묻지 않아요.
export default async function MergeInvite({ apps }: { apps: Application[] }) {
  if (apps.length === 0 || (await isViewOnly())) return null;
  const providers = await safe("mergeInvite", () => otherAccount(apps), []);
  if (providers.length === 0) return null;
  const ready = (await loginSetup()).providers.filter((p) => providers.includes(p));
  return ready.length > 0 ? <MergePopup providers={ready} /> : null;
}
