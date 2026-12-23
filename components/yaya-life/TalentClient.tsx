"use client";
import { ExternalLink, Search, UserCircle } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { EmptyState, ErrorState, LoadingRows } from "@/components/ui/EmptyState";
import { api } from "@/lib/fetcher";
import { safeUrl } from "@/lib/yaya-life";

export function TalentClient({ signedIn }: { signedIn: boolean }) {
  const [rows, setRows] = useState<any[] | null>(null);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [skill, setSkill] = useState("");
  const [availableOnly, setAvailableOnly] = useState(false);

  const load = useCallback(() => {
    const sp = new URLSearchParams();
    if (q.trim()) sp.set("q", q.trim());
    if (skill.trim()) sp.set("skill", skill.trim());
    if (availableOnly) sp.set("available", "1");
    api(`/api/yaya-life/talent?${sp}`)
      .then((r) => { setRows(r.rows); setErr(""); })
      .catch((e) => setErr(e.message));
  }, [q, skill, availableOnly]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.2em] text-brand">YAYA Life</p>
          <h1 className="text-3xl font-black tracking-tight">Talent Directory</h1>
          <p className="mt-1 text-sm text-white/65">Discover published member talent profiles. Private contact details, phone numbers and pastoral records are never exposed.</p>
        </div>
        <Link href={signedIn ? "/yaya-life/profile" : "/login?next=%2Fyaya-life%2Fprofile"} className="btn btn-primary">
          <UserCircle className="h-4 w-4" />{signedIn ? "Edit my profile" : "Sign in to create profile"}
        </Link>
      </div>

      <div className="glass grid gap-3 p-4 sm:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-white/65" />
          <input className="input pl-9" placeholder="Search name, headline, industry..." value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <input className="input" placeholder="Filter by skill (e.g. React, Design)" value={skill} onChange={(e) => setSkill(e.target.value)} />
        <label className="flex items-center gap-2.5 px-2 text-sm text-white/80">
          <input type="checkbox" className="h-4 w-4 accent-emerald-500" checked={availableOnly} onChange={(e) => setAvailableOnly(e.target.checked)} />
          Available for opportunities only
        </label>
      </div>

      {err ? <ErrorState message={err} onRetry={load} /> : !rows ? <LoadingRows /> : rows.length === 0 ? (
        <EmptyState title="No published talent profiles yet" hint="Publish your YAYA Life profile and choose Community or Public visibility to appear here." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {rows.map((t) => (
            <article key={t.id} className="glass flex flex-col gap-3 p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-bold">{t.displayName}</h2>
                  <p className="text-xs text-brand">{t.headline || t.industry || "YAYA Member"}</p>
                </div>
                {t.availableForOpportunities && <span className="badge badge-ok">Available</span>}
              </div>
              {t.bio && <p className="line-clamp-3 text-sm leading-relaxed text-white/75">{t.bio}</p>}
              <p className="text-xs text-white/65">{[t.industry, t.location, t.yearsExperience ? `${t.yearsExperience} yrs exp` : ""].filter(Boolean).join(" · ")}</p>
              {t.skills?.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {t.skills.slice(0, 6).map((s: string) => <span key={s} className="badge">{s}</span>)}
                </div>
              )}
              <div className="mt-auto flex flex-wrap gap-2 pt-2">
                {safeUrl(t.portfolioUrl) && <a href={safeUrl(t.portfolioUrl)} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">Portfolio <ExternalLink className="h-3 w-3" /></a>}
                {safeUrl(t.linkedinUrl) && <a href={safeUrl(t.linkedinUrl)} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">LinkedIn <ExternalLink className="h-3 w-3" /></a>}
                {safeUrl(t.githubUrl) && <a href={safeUrl(t.githubUrl)} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">GitHub <ExternalLink className="h-3 w-3" /></a>}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
