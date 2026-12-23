"use client";
import { ExternalLink, Loader2, Plus, Search } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { EmptyState, ErrorState, LoadingRows } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/fetcher";
import { BUSINESS_CATEGORIES, BUSINESS_TIER_LABELS, safeUrl } from "@/lib/yaya-life";

export function BusinessesClient({ signedIn, canManage }: { signedIn: boolean; canManage: boolean }) {
  const toast = useToast();
  const [rows, setRows] = useState<any[] | null>(null);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [statusFilter, setStatusFilter] = useState("published");
  const [showCreate, setShowCreate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name: "", description: "", category: "Technology", location: "", services: "", websiteUrl: "", publicContact: "", registrationInfo: "" });

  const load = useCallback(() => {
    const sp = new URLSearchParams();
    if (q.trim()) sp.set("q", q.trim());
    if (category) sp.set("category", category);
    if (canManage && statusFilter) sp.set("status", statusFilter);
    api(`/api/yaya-life/businesses?${sp}`)
      .then((r) => { setRows(r.rows); setErr(""); })
      .catch((e) => setErr(e.message));
  }, [q, category, canManage, statusFilter]);

  useEffect(() => { load(); }, [load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/api/yaya-life/businesses", {
        method: "POST",
        json: { ...form, services: form.services.split(",").map((s) => s.trim()).filter(Boolean) },
      });
      toast.ok("Business submitted for directory review");
      setShowCreate(false);
      setForm({ name: "", description: "", category: "Technology", location: "", services: "", websiteUrl: "", publicContact: "", registrationInfo: "" });
      load();
    } catch (e: any) { toast.err(e.message); }
    setBusy(false);
  };

  const manage = async (id: string, patch: Record<string, unknown>) => {
    try {
      await api(`/api/yaya-life/businesses/${id}`, { method: "PATCH", json: patch });
      toast.ok("Business updated");
      load();
    } catch (e: any) { toast.err(e.message); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.2em] text-brand">YAYA Life</p>
          <h1 className="text-3xl font-black tracking-tight">Business Directory</h1>
          <p className="mt-1 text-sm text-white/65">Member-submitted listings are clearly separated from reviewed, verified and officially partnered businesses. Listing does not imply RCCG endorsement.</p>
        </div>
        {signedIn && <button className="btn btn-primary" onClick={() => setShowCreate(true)}><Plus className="h-4 w-4" />Register business</button>}
      </div>

      <div className="glass grid gap-3 p-4 sm:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-white/65" />
          <input className="input pl-9" placeholder="Search businesses..." value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {BUSINESS_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        {canManage && (
          <select className="input" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="published">Published</option>
            <option value="pending_review">Pending review</option>
            <option value="archived">Archived</option>
            <option value="all">All statuses</option>
          </select>
        )}
      </div>

      {err ? <ErrorState message={err} onRetry={load} /> : !rows ? <LoadingRows /> : rows.length === 0 ? (
        <EmptyState title="No businesses listed yet" hint="Register a member-owned business for review to appear in the directory." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {rows.map((b) => (
            <article key={b.id} className="glass flex flex-col gap-3 p-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge">{b.category}</span>
                <span className={`badge ${b.verificationTier === "verified" || b.verificationTier === "official_partner" ? "badge-ok" : b.verificationTier === "reviewed" ? "badge-warn" : ""}`}>
                  {BUSINESS_TIER_LABELS[b.verificationTier] || b.verificationTier}
                </span>
                {b.status !== "published" && <span className="badge badge-warn capitalize">{b.status.replace(/_/g, " ")}</span>}
              </div>
              <div>
                <h2 className="text-lg font-bold">{b.name}</h2>
                {b.location && <p className="text-xs text-white/65">{b.location}</p>}
              </div>
              <p className="line-clamp-3 text-sm leading-relaxed text-white/75">{b.description}</p>
              {b.services?.length > 0 && <div className="flex flex-wrap gap-1.5">{b.services.slice(0, 5).map((s: string) => <span key={s} className="badge">{s}</span>)}</div>}
              {b.publicContact && <p className="text-xs text-white/70">Contact: {b.publicContact}</p>}
              <div className="mt-auto flex flex-wrap gap-2 pt-2">
                {safeUrl(b.websiteUrl) && <a href={safeUrl(b.websiteUrl)} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">Website <ExternalLink className="h-3 w-3" /></a>}
                {canManage && (
                  <>
                    {b.status !== "published" && <button className="btn btn-primary btn-sm" onClick={() => manage(b.id, { status: "published" })}>Approve</button>}
                    <select className="input !w-auto !py-1 text-xs" value={b.verificationTier} onChange={(e) => manage(b.id, { verificationTier: e.target.value })}>
                      <option value="member_submitted">Member-submitted</option>
                      <option value="reviewed">Reviewed</option>
                      <option value="verified">Verified</option>
                      <option value="official_partner">Official partner</option>
                    </select>
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Register a business" wide>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label">Business name *</label><input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div>
              <label className="label">Category</label>
              <select className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {BUSINESS_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div><label className="label">Location</label><input className="input" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="City or state" /></div>
            <div><label className="label">Website</label><input className="input" value={form.websiteUrl} onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })} placeholder="https://..." /></div>
            <div><label className="label">Public business contact</label><input className="input" value={form.publicContact} onChange={(e) => setForm({ ...form, publicContact: e.target.value })} placeholder="Business email or phone" /></div>
            <div><label className="label">Registration info (optional)</label><input className="input" value={form.registrationInfo} onChange={(e) => setForm({ ...form, registrationInfo: e.target.value })} placeholder="CAC / BN (voluntary)" /></div>
          </div>
          <div><label className="label">Products or services (comma-separated)</label><input className="input" value={form.services} onChange={(e) => setForm({ ...form, services: e.target.value })} /></div>
          <div><label className="label">Description *</label><textarea className="input min-h-24" required minLength={10} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <p className="text-xs text-white/65">New submissions enter review as <b>Member-submitted</b> and are never automatically marked verified or officially endorsed.</p>
          <button className="btn btn-primary" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Submit business</button>
        </form>
      </Modal>
    </div>
  );
}
