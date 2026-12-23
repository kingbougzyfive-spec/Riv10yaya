import { ServicesClient } from "@/components/yaya-life/ServicesClient";
import { getUser } from "@/lib/auth";
import { gateYayaLifePage } from "@/lib/yaya-life-server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Services Marketplace — YAYA Life" };

export default async function ServicesPage() {
  gateYayaLifePage("services");
  const user = await getUser();
  return <ServicesClient signedIn={!!user} />;
}
