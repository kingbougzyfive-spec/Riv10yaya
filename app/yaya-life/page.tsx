import {
  ArrowRight, Award, Briefcase, Building2, GraduationCap, HandHeart,
  HeartHandshake, MessageSquare, Rocket, ShieldCheck, UserCircle, Users, Wrench,
} from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { can } from "@/lib/rbac";
import { computeProfileCompletion, isYayaLifeModuleEnabled, OPPORTUNITY_CATEGORY_LABELS } from "@/lib/yaya-life";
import { gateYayaLifePage } from "@/lib/yaya-life-server";

export const dynamic = "force-dynamic";
export const metadata = { title: "YAYA Life" };

const MODULE_CARDS = [
  { href: "/yaya-life/opportunities", mod: "opportunities", title: "Opportunities Hub", desc: "Jobs, remote roles, internships, scholarships, grants and fellowships.", icon: Briefcase },
  { href: "/yaya-life/talent", mod: "talent", title: "Talent Directory", desc: "Showcase your skills, portfolio, and collaborate with members.", icon: Users },
  { href: "/yaya-life/businesses", mod: "businesses", title: "Business Directory", desc: "Discover member-owned businesses with clear verification tiers.", icon: Building2 },
  { href: "/yaya-life/services", mod: "services", title: "Services Marketplace", desc: "Find skilled service providers and send enquiries directly.", icon: Wrench },
  { href: "/yaya-life/academy", mod: "academy", title: "Skills Academy", desc: "Practical courses, lessons and progress tracking.", icon: GraduationCap },
  { href: "/yaya-life/mentorship", mod: "mentorship", title: "Mentorship", desc: "Connect with approved mentors under safeguarding guidelines.", icon: HeartHandshake },
  { href: "/yaya-life/community", mod: "community", title: "Community", desc: "Moderated spaces for discussions, resources and collaboration.", icon: MessageSquare },
  { href: "/yaya-life/passport", mod: "passport", title: "Development Passport", desc: "Document achievements, courses and service records.", icon: Award },
  { href: "/yaya-life/volunteering", mod: "volunteering", title: "Innovation & Volunteering", desc: "Join or propose initiatives benefiting church and society.", icon: HandHeart },
  { href: "/yaya-life/enterprise", mod: "enterprise", title: "Enterprise", desc: "Commercial project requests, proposals and partnerships.", icon: Rocket },
] as const;

export default async function YayaLifePage() {
  gateYayaLifePage();
  const user = await getUser();
  if (user?.mustChange) redirect(user.role === "member" ? "/member?force=1" : "/admin/account?force=1");

  const db = await getDb();
  const recentOpps = isYayaLifeModuleEnabled("opportunities")
    ? await db.Opportunity.find({ status: "published" }).sort({ publishedAt: -1, createdAt: -1 }).limit(4).lean<any[]>()
    : [];

  let stats: {
    completion: { percent: number; missing: string[] };
    saved: number;
    applied: number;
    enrollments: number;
    mentorship: number;
    businesses: number;
    enquiries: number;
    achievements: number;
    unread: number;
  } | null = null;

  if (user) {
    const [profile, saved, applied, enrollments, mentorship, businesses, enquiries, achievements, unread] = await Promise.all([
      db.YayaLifeProfile.findOne({ userId: user.id }).lean<any>(),
      db.SavedOpportunity.countDocuments({ userId: user.id }),
      db.OpportunityApplication.countDocuments({ userId: user.id }),
      db.CourseEnrollment.countDocuments({ userId: user.id }),
      db.MentorshipRequest.countDocuments({ menteeUserId: user.id, status: { $in: ["pending", "safeguarding_review", "accepted"] } }),
      db.BusinessProfile.countDocuments({ ownerId: user.id }),
      db.ServiceEnquiry.countDocuments({ providerId: user.id, status: "new" }),
      db.Achievement.countDocuments({ userId: user.id }),
      db.Notification.countDocuments({ user: user.id, readAt: null }),
    ]);
    stats = {
      completion: computeProfileCompletion(profile),
      saved,
      applied,
      enrollments,
      mentorship,
      businesses,
      enquiries,
      achievements,
      unread,
    };
  }

  const enabledModules = MODULE_CARDS.filter((m) => isYayaLifeModuleEnabled(m.mod));

  return (
    <div className="space-y-8">
      <section className="overflow-hidden rounded-3xl border border-brand/25 bg-gradient-to-br from-brand/15 via-white/[.03] to-transparent p-6 sm:p-10">
        <p className="mb-3 text-xs font-bold uppercase tracking-[.22em] text-brand">Rivers 10 YAYA · One Identity</p>
        <h1 className="max-w-3xl text-3xl font-black tracking-tight sm:text-5xl">
          {user ? `Welcome back, ${user.name.split(" ")[0]}.` : "Welcome to YAYA Life."}
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-7 text-white/70">
          Grow your career, discover opportunities, showcase your talent, build businesses, learn practical skills, and serve the community — all using your existing Rivers 10 YAYA account.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          {user ? (
            <>
              <Link href="/yaya-life/profile" className="btn btn-primary">
                <UserCircle className="h-4 w-4" />
                {stats && stats.completion.percent > 0 ? "Update my profile" : "Create my profile"}
              </Link>
              <Link href="/yaya-life/opportunities" className="btn btn-ghost">Explore opportunities</Link>
              {can(user.role, "yayaLifeAdmin") && (
                <Link href="/yaya-life/admin" className="btn btn-ghost"><ShieldCheck className="h-4 w-4" />Admin console</Link>
              )}
            </>
          ) : (
            <>
              <Link href="/login?next=%2Fyaya-life" className="btn btn-primary">Sign in to participate</Link>
              <Link href="/join" className="btn btn-ghost">Join Rivers 10 YAYA</Link>
              <Link href="/yaya-life/opportunities" className="btn btn-ghost">Browse opportunities</Link>
            </>
          )}
        </div>
      </section>

      {stats && (
        <section className="space-y-4">
          <div className="glass p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold">Profile completion</h2>
                <p className="text-xs text-white/65">
                  {stats.completion.percent === 100
                    ? "Your professional profile is complete."
                    : `Next to add: ${stats.completion.missing.slice(0, 3).join(", ")}.`}
                </p>
              </div>
              <Link href="/yaya-life/profile" className="text-sm font-bold text-brand hover:underline">{stats.completion.percent}% complete</Link>
            </div>
            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${stats.completion.percent}%` }} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Saved opportunities", value: stats.saved, href: "/yaya-life/opportunities" },
              { label: "My applications", value: stats.applied, href: "/yaya-life/opportunities" },
              { label: "Enrolled courses", value: stats.enrollments, href: "/yaya-life/academy" },
              { label: "Mentorship active", value: stats.mentorship, href: "/yaya-life/mentorship" },
              { label: "My businesses", value: stats.businesses, href: "/yaya-life/businesses" },
              { label: "New enquiries", value: stats.enquiries, href: "/yaya-life/services" },
              { label: "Passport records", value: stats.achievements, href: "/yaya-life/passport" },
              { label: "Unread notices", value: stats.unread, href: user?.role === "member" ? "/member/notifications" : "/admin/notifications" },
            ].map((item) => (
              <Link key={item.label} href={item.href} className="glass glass-hover p-4">
                <p className="text-2xl font-black text-brand">{item.value}</p>
                <p className="mt-1 text-xs text-white/70">{item.label}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {recentOpps.length > 0 && (
        <section>
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold">Recent opportunities</h2>
              <p className="text-sm text-white/65">Fresh roles, fellowships, grants and programmes.</p>
            </div>
            <Link href="/yaya-life/opportunities" className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline">
              View all <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {recentOpps.map((o) => (
              <Link key={String(o._id)} href="/yaya-life/opportunities" className="glass glass-hover p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="badge">{OPPORTUNITY_CATEGORY_LABELS[o.category as keyof typeof OPPORTUNITY_CATEGORY_LABELS] || o.category}</span>
                  <span className="badge capitalize">{o.workMode}</span>
                  {o.verified && <span className="badge badge-ok">Verified</span>}
                </div>
                <h3 className="mt-2 font-bold">{o.title}</h3>
                <p className="text-xs text-white/65">{o.organisation}{o.location ? ` · ${o.location}` : ""}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="mb-5">
          <h2 className="text-xl font-bold">Explore YAYA Life</h2>
          <p className="mt-1 text-sm text-white/65">All modules share your single Rivers 10 YAYA account and permissions.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {enabledModules.map((m) => (
            <Link key={m.href} href={m.href} className="glass glass-hover flex flex-col gap-3 p-5">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-brand/15 text-brand">
                <m.icon className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-bold">{m.title}</h3>
                <p className="mt-1 text-sm leading-6 text-white/65">{m.desc}</p>
              </div>
              <span className="mt-auto inline-flex items-center gap-1 text-xs font-semibold text-brand">
                Open module <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
