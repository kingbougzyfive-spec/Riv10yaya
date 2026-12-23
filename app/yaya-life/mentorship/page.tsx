import { MentorshipClient } from "@/components/yaya-life/MentorshipClient";
import { getUser } from "@/lib/auth";
import { gateYayaLifePage } from "@/lib/yaya-life-server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Mentorship — YAYA Life" };

export default async function MentorshipPage() {
  gateYayaLifePage("mentorship");
  const user = await getUser();
  return <MentorshipClient signedIn={!!user} />;
}
