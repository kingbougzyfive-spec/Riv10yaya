import { BusinessesClient } from "@/components/yaya-life/BusinessesClient";
import { getUser } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { gateYayaLifePage } from "@/lib/yaya-life-server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Business Directory — YAYA Life" };

export default async function BusinessesPage() {
  gateYayaLifePage("businesses");
  const user = await getUser();
  return <BusinessesClient signedIn={!!user} canManage={!!user && can(user.role, "yayaLifeDirectory")} />;
}
