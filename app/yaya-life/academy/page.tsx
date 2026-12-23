import { AcademyClient } from "@/components/yaya-life/AcademyClient";
import { getUser } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { gateYayaLifePage } from "@/lib/yaya-life-server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Skills Academy — YAYA Life" };

export default async function AcademyPage() {
  gateYayaLifePage("academy");
  const user = await getUser();
  return <AcademyClient signedIn={!!user} canManage={!!user && can(user.role, "yayaLifeAcademy")} />;
}
