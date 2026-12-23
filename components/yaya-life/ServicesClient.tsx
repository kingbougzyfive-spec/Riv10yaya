"use client";
import { ExternalLink, Loader2, Mail, Plus, Search } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { EmptyState, ErrorState, LoadingRows } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/fetcher";
import { formatNaira } from "@/lib/money";
import { safeUrl, SERVICE_CATEGORIES } from "@/lib/yaya-life";

export function ServicesClient({ signedIn }: { signedIn: boolean }) {
  const toast = useToast();
  const [rows, setRows] = useState<any[] | null>(null);
  const [enquiries, setEnquiries] = useState<{ incoming: any[]; sent: any[] } | null>(null);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [enquireTarget, setEnquireTarget] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ title: "", description: "", category: "Software development", location: "", remoteAvailable: true, pricingMode: "quote", priceNaira: 0, deliveryExpectations: "", portfolioUrl: "" });
  const [enqForm, setEnqForm] = useState({ message: "", budgetNote: "" });

  const load = useCallback(() => {
    const sp = new URLSearchParams();
    if (q.trim()) sp.set("q", q.trim());
    if (category) sp.set("category", category);
    api(`/api/yaya-life/services?${sp}`)
      .then((r) => { setRows(r.rows); setErr(""); })
      .catch((e) => setErr(e.message));
    if (signedIn) api("/api/yaya-life/enquiries").then(setEnquiries).catch(() => {});
  }, [q, category, signedIn]);

  useEffect(() => { load(); }, [load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/api/yaya-life/services", { method: "POST", json: { ...form, priceNaira: Number(form.priceNaira) || 0 } });
      toast.ok("Service published");
      setShowCreate(false);
      setForm({ title: "", description: "", category: "Software development", location: "", remoteAvailable: true, pricingMode: "quote", priceNaira: 0, deliveryExpectations: "", portfolioUrl: "" });
      load();
    } catch (e: any) { toast.err(e.message); }
    setBusy(false);
  };

  const sendEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enquireTarget) return;
    setBusy(true);
    try {
      await api(`/api/yaya-life/services/${enquireTarget.id}`, { method: "POST", json: enqForm });
      toast.ok("Enquiry sent to provider");
      setEnquireTarget(null);
      setEnqForm({ message: "", budgetNote: "" });
      load();
    } catch (e: any) { toast.err(e.message); }
    setBusy(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.2em] text-brand">YAYA Life</p>
          <h1 className="text-3xl font-black tracking-tight">Services Marketplace</h1>
          <p className="mt-1 text-sm text-white/65">Discovery and enquiries for professional services. No escrow, wallets or payment processing are held on the platform.</p>
        </div>
        {signedIn && <button className="btn btn-primary" onClick={() => setShowCreate(true)}><Plus className="h-4 w-4" />Offer a service</button>}
      </div>

      <div className="glass grid gap-3 p-4 sm:grid-cols-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-white/65" />
          <input className="input pl-9" placeholder="Search services..." value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {SERVICE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {err ? <ErrorState message={err} onRetry={load} /> : !rows ? <LoadingRows /> : rows.length === 0 ? (
        <EmptyState title="No services listed yet" hint="List your professional service to start receiving enquiries." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {rows.map((s) => (
            <article key={s.id} className="glass flex flex-col gap-3 p-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge">{s.category}</span>
                {s.remoteAvailable && <span className="badge badge-ok">Remote OK</span>}
              </div>
              <div>
                <h2 className="text-lg font-bold">{s.title}</h2>
                <p className="text-xs text-white/65">By {s.providerName}{s.location ? ` · ${s.location}` : ""}</p>
              </div>
              <p className="line-clamp-3 text-sm leading-relaxed text-white/75">{s.description}</p>
              <p className="text-sm font-bold text-accent">
                {s.pricingMode === "quote" ? "Request quote" : s.pricingMode === "starting_at" ? `From ${formatNaira(s.priceKobo)}` : formatNaira(s.priceKobo)}
              </p>
              <div className="mt-auto flex flex-wrap gap-2 pt-2">
                {safeUrl(s.portfolioUrl) && <a href={safeUrl(s.portfolioUrl)} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">Portfolio <ExternalLink className="h-3 w-3" /></a>}
                {signedIn && !s.isOwner && <button className="btn btn-primary btn-sm" onClick={() => setEnquireTarget(s)}><Mail className="h-3.5 w-3.5" />Enquire</button>}
              </div>
            </article>
          ))}
        </div>
      )}

      {signedIn && enquiries && (enquiries.incoming.length > 0 || enquiries.sent.length > 0) && (
        <section className="grid gap-4 md:grid-cols-2">
          <div className="glass p-5">
            <h2 className="mb-3 font-bold">Incoming enquiries ({enquiries.incoming.length})</h2>
            <div className="space-y-2 text-sm">
              {enquiries.incoming.map((e) => (
                <div key={e.id} className="rounded-xl bg-white/5 p-3">
                  <div className="flex justify-between gap-2"><b>{e.serviceTitle}</b><span className="badge capitalize">{e.status}</span></div>
                  <p className="text-xs text-white/65">From {e.otherName}</p>
                  <p className="mt-1 text-white/80">{e.message}</p>
                </div>
              ))}
              {enquiries.incoming.length === 0 && <p className="text-xs text-white/65">No incoming enquiries yet.</p>}
            </div>
          </div>
          <div className="glass p-5">
            <h2 className="mb-3 font-bold">Sent enquiries ({enquiries.sent.length})</h2>
            <div className="space-y-2 text-sm">
              {enquiries.sent.map((e) => (
                <div key={e.id} className="rounded-xl bg-white/5 p-3">
                  <div className="flex justify-between gap-2"><b>{e.serviceTitle}</b><span className="badge capitalize">{e.status}</span></div>
                  <p className="text-xs text-white/65">To {e.otherName}</p>
                  <p className="mt-1 text-white/80">{e.message}</p>
                </div>
              ))}
              {enquiries.sent.length === 0 && <p className="text-xs text-white/65">You have not sent any enquiries yet.</p>}
            </div>
          </div>
        </section>
      )}

      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Offer a professional service" wide>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label">Service title *</label><input className="input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
            <div><label className="label">Category</label><select className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{SERVICE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
            <div><label className="label">Pricing mode</label><select className="input" value={form.pricingMode} onChange={(e) => setForm({ ...form, pricingMode: e.target.value })}><option value="quote">Request quote</option><option value="starting_at">Starting at</option><option value="fixed">Fixed price</option></select></div>
            {form.pricingMode !== "quote" && <div><label className="label">Price (NGN)</label><input className="input" type="number" min={0} value={form.priceNaira} onChange={(e) => setForm({ ...form, priceNaira: Number(e.target.value) })} /></div>}
            <div><label className="label">Location</label><input className="input" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></div>
            <div><label className="label">Portfolio URL</label><input className="input" value={form.portfolioUrl} onChange={(e) => setForm({ ...form, portfolioUrl: e.target.value })} placeholder="https://..." /></div>
          </div>
          <div><label className="label">Description *</label><textarea className="input min-h-24" required minLength={10} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-emerald-500" checked={form.remoteAvailable} onChange={(e) => setForm({ ...form, remoteAvailable: e.target.checked })} />Available remotely</label>
          <button className="btn btn-primary" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Publish service</button>
        </form>
      </Modal>

      <Modal open={!!enquireTarget} onClose={() => setEnquireTarget(null)} title={enquireTarget ? `Enquire: ${enquireTarget.title}` : "Enquire"}>
        <form onSubmit={sendEnquiry} className="space-y-4">
          <div><label className="label">Message *</label><textarea className="input min-h-24" required minLength={10} value={enqForm.message} onChange={(e) => setEnqForm({ ...enqForm, message: e.target.value })} placeholder="Describe what you need and your timeline." /></div>
          <div><label className="label">Budget note (optional)</label><input className="input" value={enqForm.budgetNote} onChange={(e) => setEnqForm({ ...enqForm, budgetNote: e.target.value })} /></div>
          <button className="btn btn-primary" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Send enquiry</button>
        </form>
      </Modal>
    </div>
  );
}
