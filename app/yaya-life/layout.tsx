import type { ReactNode } from "react";
import { YayaLifeShell } from "@/components/yaya-life/YayaLifeShell";
import { getUser } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { isYayaLifeModuleEnabled, YAYA_LIFE_MODULES } from "@/lib/yaya-life";
import { gateYayaLifePage } from "@/lib/yaya-life-server";

export const dynamic = "force-dynamic";

export default async function YayaLifeLayout({ children }: { children: ReactNode }) {
  gateYayaLifePage();
  const user = await getUser();
  const modules = Object.fromEntries(YAYA_LIFE_MODULES.map((m) => [m, isYayaLifeModuleEnabled(m)]));
  return (
    <YayaLifeShell
      user={user ? { name: user.name, role: user.role } : null}
      canAdmin={!!user && can(user.role, "yayaLifeAdmin")}
      modules={modules}
    >
      {children}
    </YayaLifeShell>
  );
}
