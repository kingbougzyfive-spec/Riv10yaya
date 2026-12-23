import { redirect } from "next/navigation";
import { EnterpriseClient } from "@/components/yaya-life/EnterpriseClient";
import { getUser, requirePageUser } from "@/lib/auth";
import { PERMS } from "@/lib/rbac";
import { gateYayaLifePage } from "@/lib/yaya-life-server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Enterprise — YAYA Life" };

export default async function EnterprisePage() {
  gateYayaLifePage("enterprise");
  const session = await getUser();
  if (!session) redirect("/login?next=%2Fyaya-life%2Fenterprise");
  await requirePageUser(PERMS.yayaLifeProfile);
  return <EnterpriseClient />;
}
