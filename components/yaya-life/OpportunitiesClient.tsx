"use client";
import { Bookmark, CheckCircle2, ExternalLink, Flag, Loader2, Plus, Search } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { EmptyState, ErrorState, LoadingRows } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/fetcher";
import { OPPORTUNITY_CATEGORIES, OPPORTUNITY_CATEGORY_LABELS, REPORT_REASONS, REPORT_REASON_LABELS, safeUrl } from "@/lib/yaya-life";

type Props = { signedIn: boolean; canManage: boolean };

export function OpportunitiesClient({ signedIn, canManage }: Props) {
  const toast = useToast();
  const [rows, setRows] = useState<any[] | null>(null);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [workMode, setWorkMode] = useState("");
  const [statusFilter, setStatusFilter] = useState("published");
  const [showCreate, setShowCreate] = useState(false);
  const [applyTarget, setApplyTarget] = useState<any>(null);
  const [reportTarget, setReportTarget] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    title: "", organisation: "", category: "employment", location: "", workMode: "physical",
    description: "", eligibility: "", qualifications: "", deadline: "", applicationUrl: "",
    internalApplyEnabled: false, contactEmail: "", publishNow: false,
  });
  const [appForm, setAppForm] = useState({ coverNote: "", portfolioUrl: "" });
  const [repForm, setRepForm] = useState({ reason: "misleading_opportunity", details: "" });

  const load = useCallback(() => {
    const sp = new URLSearchParams();
    if (q.trim()) sp.set("q", q.trim());
    if (category) sp.set("category", category);
    if (workMode) sp.set("workMode", workMode);
    if (canManage && statusFilter) sp.set("status", statusFilter);
    api(`/api/yaya-life/opportunities?${sp}`)
      .then((r) => { setRows(r.rows); setErr(""); })
      .catch((e) => setErr(e.message));
  }, [q, category, workMode, canManage, statusFilter]);

  useEffect(() => { load(); }, [load]);

  const submitNew = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api("/api/yaya-life/opportunities", { method: "POST", json: form });
      toast.ok(r.status === "published" ? "Opportunity published" : "Opportunity submitted for review");
      setShowCreate(false);
      setForm({ title: "", organisation: "", category: "employment", location: "", workMode: "physical", description: "", eligibility: "", qualifications: "", deadline: "", applicationUrl: "", internalApplyEnabled: false, contactEmail: "", publishNow: false });
      load();
    } catch (e: any) { toast.err(e.message); }
    setBusy(false);
  };

  const toggleSave = async (id: string) => {
    if (!signedIn) { toast.err("Please sign in to save opportunities."); return; }
    try {
      const r = await api(`/api/yaya-life/opportunities/${id}`, { method: "POST", json: { action: "toggle_save" } });
      toast.ok(r.saved ? "Saved to your dashboard" : "Removed from saved");
      load();
    } catch (e: any) { toast.err(e.message); }
  };

  const submitApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyTarget) return;
    setBusy(true);
    try {
      await api(`/api/yaya-life/opportunities/${applyTarget.id}`, { method: "POST", json: { action: "apply", ...appForm } });
      toast.ok("Application submitted");
      setApplyTarget(null);
      setAppForm({ coverNote: "", portfolioUrl: "" });
      load();
    } catch (e: any) { toast.err(e.message); }
    setBusy(false);
  };

  const manage = async (id: string, patch: Record<string, unknown>) => {
    try {
      await api(`/api/yaya-life/opportunities/${id}`, { method: "PATCH", json: patch });
      toast.ok("Opportunity updated");
      load();
    } catch (e: any) { toast.err(e.message); }
  };

  const submitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget) return;
    setBusy(true);
    try {
      await api("/api/yaya-life/reports", { method: "POST", json: { targetType: "opportunity", targetId: reportTarget, ...repForm } });
      toast.ok("Report submitted for review");
      setReportTarget(null);
      setRepForm({ reason: "misleading_opportunity", details: "" });
    } catch (e: any) { toast.err(e.message); }
    setBusy(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.2em] text-brand">YAYA Life</p>
          <h1 className="text-3xl font-black tracking-tight">Opportunities Hub</h1>
          <p className="mt-1 text-sm text-white/65">Jobs, remote roles, internships, scholarships, grants and training programmes. Verified badges are granted only after review.</p>
        </div>
        {signedIn && (
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}><Plus className="h-4 w-4" />Submit opportunity</button>
        )}
      </div>

      <div className="glass grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-white/65" />
          <input className="input pl-9" placeholder="Search title or organisation..." value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {OPPORTUNITY_CATEGORIES.map((c) => <option key={c} value={c}>{OPPORTUNITY_CATEGORY_LABELS[c]}</option>)}
        </select>
        <select className="input" value={workMode} onChange={(e) => setWorkMode(e.target.value)}>
          <option value="">Remote & physical</option>
          <option value="remote">Remote</option>
          <option value="hybrid">Hybrid</option>
          <option value="physical">Physical</option>
        </select>
        {canManage && (
          <select className="input" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="published">Published</option>
            <option value="pending_review">Pending review</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
            <option value="all">All statuses</option>
          </select>
        )}
      </div>

      {err ? <ErrorState message={err} onRetry={load} /> : !rows ? <LoadingRows /> : rows.length === 0 ? (
        <EmptyState title="No opportunities match your filters" hint="Try clearing filters or submit an approved opportunity for review." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {rows.map((o) => {
            const href = safeUrl(o.applicationUrl);
            return (
              <article key={o.id} className="glass flex flex-col gap-3 p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="badge">{OPPORTUNITY_CATEGORY_LABELS[o.category as keyof typeof OPPORTUNITY_CATEGORY_LABELS] || o.category}</span>
                  <span className="badge capitalize">{o.workMode}</span>
                  {o.verified && <span className="badge badge-ok"><CheckCircle2 className="h-3 w-3" />Verified</span>}
                  {o.status !== "published" && <span className="badge badge-warn capitalize">{o.status.replace(/_/g, " ")}</span>}
                  {o.applicationStatus && <span className="badge badge-ok capitalize">Applied: {o.applicationStatus}</span>}
                </div>
                <div>
                  <h2 className="text-lg font-bold">{o.title}</h2>
                  <p className="text-xs text-white/65">{o.organisation}{o.location ? ` · ${o.location}` : ""}{o.deadline ? ` · Deadline: ${new Date(o.deadline).toLocaleDateString("en-NG", { dateStyle: "medium" })}` : ""}</p>
                </div>
                <p className="line-clamp-3 text-sm leading-relaxed text-white/75">{o.description}</p>
                <div className="mt-auto flex flex-wrap items-center gap-2 pt-2">
                  {href && (
                    <a href={href} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">
                      Apply externally <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                  {o.internalApplyEnabled && signedIn && !o.applicationStatus && (
                    <button className="btn btn-primary btn-sm" onClick={() => setApplyTarget(o)}>Apply here</button>
                  )}
                  {signedIn && (
                    <>
                      <button className="btn btn-ghost btn-sm" onClick={() => toggleSave(o.id)}>
                        <Bookmark className={`h-3.5 w-3.5 ${o.saved ? "fill-current text-brand" : ""}`} />{o.saved ? "Saved" : "Save"}
                      </button>
                      <button className="btn btn-ghost btn-sm" onClick={() => setReportTarget(o.id)} aria-label="Report opportunity">
                        <Flag className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                  {canManage && (
                    <>
                      {o.status !== "published" && <button className="btn btn-ghost btn-sm text-brand" onClick={() => manage(o.id, { status: "published" })}>Publish</button>}
                      <button className="btn btn-ghost btn-sm" onClick={() => manage(o.id, { verified: !o.verified })}>{o.verified ? "Unverify" : "Verify"}</button>
                      {o.status !== "archived" && <button className="btn btn-ghost btn-sm" onClick={() => manage(o.id, { status: "archived" })}>Archive</button>}
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Submit an opportunity" wide>
        <form onSubmit={submitNew} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label">Title *</label><input className="input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
            <div><label className="label">Organisation *</label><input className="input" required value={form.organisation} onChange={(e) => setForm({ ...form, organisation: e.target.value })} /></div>
            <div>
              <label className="label">Category</label>
              <select className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {OPPORTUNITY_CATEGORIES.map((c) => <option key={c} value={c}>{OPPORTUNITY_CATEGORY_LABELS[c]}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Work mode</label>
              <select className="input" value={form.workMode} onChange={(e) => setForm({ ...form, workMode: e.target.value })}>
                <option value="physical">Physical</option>
                <option value="remote">Remote</option>
                <option value="hybrid">Hybrid</option>
              </select>
            </div>
            <div><label className="label">Location</label><input className="input" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Port Harcourt / Remote" /></div>
            <div><label className="label">Application deadline</label><input className="input" type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} /></div>
            <div className="sm:col-span-2"><label className="label">External application URL</label><input className="input" value={form.applicationUrl} onChange={(e) => setForm({ ...form, applicationUrl: e.target.value })} placeholder="https://..." /></div>
          </div>
          <div><label className="label">Description *</label><textarea className="input min-h-24" required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <div><label className="label">Eligibility requirements</label><textarea className="input min-h-16" value={form.eligibility} onChange={(e) => setForm({ ...form, eligibility: e.target.value })} /></div>
          {canManage && (
            <div className="flex flex-wrap gap-4 text-sm">
              <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-emerald-500" checked={form.publishNow} onChange={(e) => setForm({ ...form, publishNow: e.target.checked })} />Publish immediately</label>
              <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-emerald-500" checked={form.internalApplyEnabled} onChange={(e) => setForm({ ...form, internalApplyEnabled: e.target.checked })} />Enable internal application</label>
            </div>
          )}
          <button className="btn btn-primary" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Submit opportunity</button>
        </form>
      </Modal>

      <Modal open={!!applyTarget} onClose={() => setApplyTarget(null)} title={applyTarget ? `Apply: ${applyTarget.title}` : "Apply"}>
        <form onSubmit={submitApp} className="space-y-4">
          <div><label className="label">Cover note *</label><textarea className="input min-h-28" required minLength={10} value={appForm.coverNote} onChange={(e) => setAppForm({ ...appForm, coverNote: e.target.value })} placeholder="Briefly explain why you are a good fit." /></div>
          <div><label className="label">Portfolio / CV link</label><input className="input" value={appForm.portfolioUrl} onChange={(e) => setAppForm({ ...appForm, portfolioUrl: e.target.value })} placeholder="https://..." /></div>
          <button className="btn btn-primary" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Submit application</button>
        </form>
      </Modal>

      <Modal open={!!reportTarget} onClose={() => setReportTarget(null)} title="Report opportunity">
        <form onSubmit={submitReport} className="space-y-4">
          <div>
            <label className="label">Reason</label>
            <select className="input" value={repForm.reason} onChange={(e) => setRepForm({ ...repForm, reason: e.target.value })}>
              {REPORT_REASONS.map((r) => <option key={r} value={r}>{REPORT_REASON_LABELS[r]}</option>)}
            </select>
          </div>
          <div><label className="label">Details</label><textarea className="input min-h-20" value={repForm.details} onChange={(e) => setRepForm({ ...repForm, details: e.target.value })} /></div>
          <button className="btn btn-danger" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Submit report</button>
        </form>
      </Modal>
    </div>
  );
}
