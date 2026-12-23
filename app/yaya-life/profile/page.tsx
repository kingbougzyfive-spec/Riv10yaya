import { redirect } from "next/navigation";
import { YayaLifeProfileForm } from "@/components/yaya-life/YayaLifeProfileForm";
import { getUser, requirePageUser } from "@/lib/auth";
import { PERMS } from "@/lib/rbac";

export const dynamic = "force-dynamic";
export const metadata = { title: "My YAYA Life profile" };

export default async function YayaLifeProfilePage() {
  const session = await getUser();
  if (!session) redirect("/login?next=%2Fyaya-life%2Fprofile");
  await requirePageUser(PERMS.yayaLifeProfile);
  return (
    <section className="mx-auto max-w-3xl">
      <p className="mb-2 text-xs font-bold uppercase tracking-[.2em] text-brand">YAYA Life</p>
      <h1 className="text-3xl font-black tracking-tight">My professional profile</h1>
      <p className="mb-7 mt-2 text-sm leading-6 text-white/65">
        Manage your talent profile, links, skills, and visibility. Your profile stays linked to your existing Rivers 10 YAYA account and is private by default.
      </p>
      <YayaLifeProfileForm />
    </section>
  );
}
