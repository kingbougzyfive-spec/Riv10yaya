import { redirect } from "next/navigation";
import { PassportClient } from "@/components/yaya-life/PassportClient";
import { getUser, requirePageUser } from "@/lib/auth";
import { PERMS } from "@/lib/rbac";
import { gateYayaLifePage } from "@/lib/yaya-life-server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Development Passport — YAYA Life" };

export default async function PassportPage() {
  gateYayaLifePage("passport");
  const session = await getUser();
  if (!session) redirect("/login?next=%2Fyaya-life%2Fpassport");
  await requirePageUser(PERMS.yayaLifeProfile);
  return <PassportClient />;
}
