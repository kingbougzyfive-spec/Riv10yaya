import { redirect } from "next/navigation";
import { YayaLifeAdminClient } from "@/components/yaya-life/YayaLifeAdminClient";
import { getUser, requirePageUser } from "@/lib/auth";
import { PERMS } from "@/lib/rbac";
import { gateYayaLifePage } from "@/lib/yaya-life-server";

export const dynamic = "force-dynamic";
export const metadata = { title: "YAYA Life Admin" };

export default async function YayaLifeAdminPage() {
  gateYayaLifePage();
  const session = await getUser();
  if (!session) redirect("/login?next=%2Fyaya-life%2Fadmin");
  await requirePageUser(PERMS.yayaLifeAdmin);
  return <YayaLifeAdminClient />;
}
