import { OpportunitiesClient } from "@/components/yaya-life/OpportunitiesClient";
import { getUser } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { gateYayaLifePage } from "@/lib/yaya-life-server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Opportunities Hub — YAYA Life" };

export default async function OpportunitiesPage() {
  gateYayaLifePage("opportunities");
  const user = await getUser();
  return <OpportunitiesClient signedIn={!!user} canManage={!!user && can(user.role, "yayaLifeOpportunities")} />;
}
