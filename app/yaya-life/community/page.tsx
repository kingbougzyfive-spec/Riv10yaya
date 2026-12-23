import { CommunityClient } from "@/components/yaya-life/CommunityClient";
import { getUser } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { gateYayaLifePage } from "@/lib/yaya-life-server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Community — YAYA Life" };

export default async function CommunityPage() {
  gateYayaLifePage("community");
  const user = await getUser();
  return <CommunityClient signedIn={!!user} isMod={!!user && can(user.role, "yayaLifeModerateAct")} />;
}
