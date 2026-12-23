"use client";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft, Award, Briefcase, Building2, GraduationCap, HandHeart,
  HeartHandshake, LayoutDashboard, LogIn, LogOut, Menu, MessageSquare,
  Rocket, ShieldCheck, UserCircle, Users, Wrench, X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { cn } from "@/lib/cn";
import { signOutEverywhereLocal } from "@/lib/session-client";

export type YayaLifeNavProps = {
  user: { name: string; role: string } | null;
  canAdmin: boolean;
  modules: Record<string, boolean>;
  children: ReactNode;
};

const ALL_LINKS = [
  { href: "/yaya-life", label: "Dashboard", icon: LayoutDashboard, mod: null },
  { href: "/yaya-life/opportunities", label: "Opportunities", icon: Briefcase, mod: "opportunities" },
  { href: "/yaya-life/talent", label: "Talent", icon: Users, mod: "talent" },
  { href: "/yaya-life/businesses", label: "Businesses", icon: Building2, mod: "businesses" },
  { href: "/yaya-life/services", label: "Services", icon: Wrench, mod: "services" },
  { href: "/yaya-life/academy", label: "Academy", icon: GraduationCap, mod: "academy" },
  { href: "/yaya-life/mentorship", label: "Mentorship", icon: HeartHandshake, mod: "mentorship" },
  { href: "/yaya-life/community", label: "Community", icon: MessageSquare, mod: "community" },
  { href: "/yaya-life/passport", label: "Passport", icon: Award, mod: "passport" },
  { href: "/yaya-life/volunteering", label: "Volunteer", icon: HandHeart, mod: "volunteering" },
  { href: "/yaya-life/enterprise", label: "Enterprise", icon: Rocket, mod: "enterprise" },
] as const;

export function YayaLifeShell({ user, canAdmin, modules, children }: YayaLifeNavProps) {
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const links = ALL_LINKS.filter((l) => !l.mod || modules[l.mod]);
  const portalHref = !user ? "/login" : user.role === "member" ? "/member" : user.role === "parish_admin" ? "/portal" : "/admin";
  const portalLabel = !user ? "Sign in" : user.role === "member" ? "Member portal" : user.role === "parish_admin" ? "Parish portal" : "Admin console";

  const isActive = (href: string) => (href === "/yaya-life" ? path === "/yaya-life" : path.startsWith(href));

  return (
    <div className="min-h-dvh">
      <header className="glass-strong sticky top-0 z-40 rounded-none border-x-0 border-t-0 px-3 py-2.5 backdrop-blur-xl sm:px-6">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link href="/" className="btn btn-ghost btn-sm shrink-0 border-brand/35 text-brand hover:bg-brand/15" title="Return to Main Rivers 10 YAYA">
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Main YAYA</span>
            </Link>
            <Link href="/yaya-life" className="truncate text-base font-black tracking-tight sm:text-lg">
              YAYA <span className="text-brand">LIFE</span>
            </Link>
          </div>

          <nav aria-label="YAYA Life navigation" className="hidden items-center gap-1 xl:flex">
            {links.slice(0, 7).map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={cn(
                  "flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition",
                  isActive(l.href) ? "bg-brand/20 text-brand" : "text-white/75 hover:bg-white/10 hover:text-white",
                )}
              >
                <l.icon className="h-3.5 w-3.5" />
                {l.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            {canAdmin && (
              <Link href="/yaya-life/admin" className={cn("btn btn-ghost btn-sm hidden md:inline-flex", isActive("/yaya-life/admin") && "border-brand/40 text-brand")}>
                <ShieldCheck className="h-3.5 w-3.5" />Admin
              </Link>
            )}
            {user ? (
              <Link href="/yaya-life/profile" className={cn("btn btn-ghost btn-sm hidden sm:inline-flex", isActive("/yaya-life/profile") && "border-brand/40 text-brand")}>
                <UserCircle className="h-3.5 w-3.5" />My profile
              </Link>
            ) : (
              <Link href={`/login?next=${encodeURIComponent(path || "/yaya-life")}`} className="btn btn-primary btn-sm hidden sm:inline-flex">
                <LogIn className="h-3.5 w-3.5" />Sign in
              </Link>
            )}
            <ThemeToggle />
            <button className="btn btn-ghost btn-sm" onClick={() => setOpen(true)} aria-label="Open YAYA Life menu">
              <Menu className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <div className="border-b border-white/10 bg-white/[.02]">
        <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-3 py-2 sm:px-6">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition",
                isActive(l.href) ? "bg-brand/20 text-brand" : "text-white/70 hover:bg-white/10 hover:text-white",
              )}
            >
              <l.icon className="h-3.5 w-3.5" />
              {l.label}
            </Link>
          ))}
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <>
            <motion.div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <motion.aside
              className="glass-strong fixed inset-y-0 right-0 z-50 flex w-72 flex-col rounded-none p-4"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
            >
              <div className="mb-4 flex items-center justify-between">
                <p className="text-base font-black">YAYA <span className="text-brand">LIFE</span></p>
                <button className="btn btn-ghost btn-sm" onClick={() => setOpen(false)} aria-label="Close menu"><X className="h-4 w-4" /></button>
              </div>
              <Link href="/" onClick={() => setOpen(false)} className="btn btn-primary mb-4 w-full justify-center">
                <ArrowLeft className="h-4 w-4" />Back to Main YAYA
              </Link>
              <nav className="flex-1 space-y-1 overflow-y-auto">
                {links.map((l) => (
                  <Link
                    key={l.href}
                    href={l.href}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition",
                      isActive(l.href) ? "bg-brand/15 text-brand" : "text-white/75 hover:bg-white/10 hover:text-white",
                    )}
                  >
                    <l.icon className="h-4 w-4" />{l.label}
                  </Link>
                ))}
                {canAdmin && (
                  <Link href="/yaya-life/admin" onClick={() => setOpen(false)} className={cn("flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium", isActive("/yaya-life/admin") ? "bg-brand/15 text-brand" : "text-white/75 hover:bg-white/10 hover:text-white")}>
                    <ShieldCheck className="h-4 w-4" />YAYA Life Admin
                  </Link>
                )}
              </nav>
              <div className="mt-4 space-y-2 border-t border-white/10 pt-4">
                {user ? (
                  <>
                    <div className="rounded-xl bg-white/5 px-3 py-2">
                      <p className="truncate text-sm font-semibold">{user.name}</p>
                      <p className="text-xs text-white/65 capitalize">{user.role.replace(/_/g, " ")}</p>
                    </div>
                    <Link href="/yaya-life/profile" onClick={() => setOpen(false)} className="btn btn-ghost w-full justify-start">
                      <UserCircle className="h-4 w-4" />My profile
                    </Link>
                    <Link href={portalHref} onClick={() => setOpen(false)} className="btn btn-ghost w-full justify-start">
                      <ArrowLeft className="h-4 w-4" />{portalLabel}
                    </Link>
                    <button
                      className="flex w-full items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm text-white/70 hover:bg-red-500/10 hover:text-red-300"
                      onClick={async () => {
                        await signOutEverywhereLocal();
                        setOpen(false);
                        router.push("/login");
                        router.refresh();
                      }}
                    >
                      <LogOut className="h-4 w-4" />Sign out
                    </button>
                  </>
                ) : (
                  <>
                    <Link href={`/login?next=${encodeURIComponent(path || "/yaya-life")}`} onClick={() => setOpen(false)} className="btn btn-primary w-full justify-center">
                      <LogIn className="h-4 w-4" />Sign in
                    </Link>
                    <Link href="/join" onClick={() => setOpen(false)} className="btn btn-ghost w-full justify-center">
                      Join Rivers 10 YAYA
                    </Link>
                  </>
                )}
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <main id="content" className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10">{children}</main>

      <footer className="mx-auto mt-10 max-w-7xl border-t border-white/10 px-4 py-6 text-xs text-white/65 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p>YAYA Life is part of Rivers 10 YAYA · One identity, one platform.</p>
          <div className="flex items-center gap-4">
            <Link href="/" className="text-brand hover:underline">Main YAYA</Link>
            <Link href="/yaya-life/community" className="hover:text-white">Safety & community rules</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
