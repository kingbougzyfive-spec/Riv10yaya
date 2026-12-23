import { TalentClient } from "@/components/yaya-life/TalentClient";
import { getUser } from "@/lib/auth";
import { gateYayaLifePage } from "@/lib/yaya-life-server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Talent Directory — YAYA Life" };

export default async function TalentPage() {
  gateYayaLifePage("talent");
  const user = await getUser();
  return <TalentClient signedIn={!!user} />;
}
