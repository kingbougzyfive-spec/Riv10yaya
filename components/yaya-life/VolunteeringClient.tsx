"use client";
import { Loader2, Plus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { EmptyState, ErrorState, LoadingRows } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/fetcher";
import { VOLUNTEER_CATEGORIES } from "@/lib/yaya-life";

export function VolunteeringClient({ signedIn }: { signedIn: boolean }) {
  const toast = useToast();
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState("");
  const [showPropose, setShowPropose] = useState(false);
  const [applyTarget, setApplyTarget] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ title: "", description: "", category: "Community development", location: "", requirements: "", teamSize: 10, publishNow: false });
  const [appForm, setAppForm] = useState({ motivation: "", skillsNote: "" });

  const load = useCallback(() => {
    api("/api/yaya-life/volunteering").then((r) => { setData(r); setErr(""); }).catch((e) => setErr(e.message));
  }, []);
  useEffect(() => { load(); }, [load]);

  const post = async (body: Record<string, unknown>, msg: string) => {
    setBusy(true);
    try {
      await api("/api/yaya-life/volunteering", { method: "POST", json: body });
      toast.ok(msg);
      load();
      return true;
    } catch (e: any) { toast.err(e.message); return false; }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.2em] text-brand">YAYA Life</p>
          <h1 className="text-3xl font-black tracking-tight">Innovation & Volunteering</h1>
          <p className="mt-1 text-sm text-white/65">Discover, propose and join community impact and innovation initiatives.</p>
        </div>
        {signedIn && <button className="btn btn-primary" onClick={() => setShowPropose(true)}><Plus className="h-4 w-4" />Propose initiative</button>}
      </div>

      {err ? <ErrorState message={err} onRetry={load} /> : !data ? <LoadingRows /> : data.rows.length === 0 ? (
        <EmptyState title="No open initiatives yet" hint="Propose a volunteer or innovation project to get started." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {data.rows.map((v: any) => (
            <article key={v.id} className="glass flex flex-col gap-3 p-5">
              <div className="flex flex-wrap gap-2">
                <span className="badge">{v.category}</span>
                <span className={`badge capitalize ${v.status === "open" || v.status === "active" ? "badge-ok" : "badge-warn"}`}>{v.status.replace(/_/g, " ")}</span>
                {v.myStatus && <span className="badge badge-ok capitalize">{v.myStatus}</span>}
              </div>
              <h2 className="text-lg font-bold">{v.title}</h2>
              <p className="text-xs text-white/65">{[v.location, v.teamSize ? `Target team: ${v.teamSize}` : ""].filter(Boolean).join(" · ")}</p>
              <p className="line-clamp-3 text-sm text-white/75">{v.description}</p>
              <div className="mt-auto flex flex-wrap gap-2 pt-2">
                {signedIn && !v.myStatus && (v.status === "open" || v.status === "active") && (
                  <button className="btn btn-primary btn-sm" onClick={() => setApplyTarget(v)}>Volunteer</button>
                )}
                {data.isManager && v.status === "pending_review" && (
                  <button className="btn btn-primary btn-sm" onClick={() => post({ action: "review", initiativeId: v.id, status: "open" }, "Initiative approved")}>Approve</button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal open={showPropose} onClose={() => setShowPropose(false)} title="Propose an initiative" wide>
        <form className="space-y-4" onSubmit={async (e) => {
          e.preventDefault();
          if (await post({ action: "propose", ...form, teamSize: Number(form.teamSize) || 0 }, "Initiative submitted")) setShowPropose(false);
        }}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label">Title *</label><input className="input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
            <div><label className="label">Category</label><select className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{VOLUNTEER_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
            <div><label className="label">Location</label><input className="input" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></div>
            <div><label className="label">Team size target</label><input className="input" type="number" min={0} value={form.teamSize} onChange={(e) => setForm({ ...form, teamSize: Number(e.target.value) })} /></div>
          </div>
          <div><label className="label">Description *</label><textarea className="input min-h-24" required minLength={10} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <div><label className="label">Requirements</label><textarea className="input min-h-16" value={form.requirements} onChange={(e) => setForm({ ...form, requirements: e.target.value })} /></div>
          {data?.isManager && <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-emerald-500" checked={form.publishNow} onChange={(e) => setForm({ ...form, publishNow: e.target.checked })} />Open immediately</label>}
          <button className="btn btn-primary" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Submit initiative</button>
        </form>
      </Modal>

      <Modal open={!!applyTarget} onClose={() => setApplyTarget(null)} title={applyTarget ? `Join: ${applyTarget.title}` : "Volunteer"}>
        <form className="space-y-4" onSubmit={async (e) => {
          e.preventDefault();
          if (await post({ action: "apply", initiativeId: applyTarget.id, ...appForm }, "Volunteer registration submitted")) { setApplyTarget(null); setAppForm({ motivation: "", skillsNote: "" }); }
        }}>
          <div><label className="label">Why would you like to help? *</label><textarea className="input min-h-24" required minLength={10} value={appForm.motivation} onChange={(e) => setAppForm({ ...appForm, motivation: e.target.value })} /></div>
          <div><label className="label">Relevant skills</label><input className="input" value={appForm.skillsNote} onChange={(e) => setAppForm({ ...appForm, skillsNote: e.target.value })} /></div>
          <button className="btn btn-primary" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Register to volunteer</button>
        </form>
      </Modal>
    </div>
  );
}
