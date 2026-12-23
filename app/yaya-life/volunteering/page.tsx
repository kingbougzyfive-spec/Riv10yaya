import { VolunteeringClient } from "@/components/yaya-life/VolunteeringClient";
import { getUser } from "@/lib/auth";
import { gateYayaLifePage } from "@/lib/yaya-life-server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Innovation & Volunteering — YAYA Life" };

export default async function VolunteeringPage() {
  gateYayaLifePage("volunteering");
  const user = await getUser();
  return <VolunteeringClient signedIn={!!user} />;
}
