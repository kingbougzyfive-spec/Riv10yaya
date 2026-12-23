"use client";
import { Award, CheckCircle2, ExternalLink, Loader2, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { EmptyState, ErrorState, LoadingRows } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/fetcher";
import { ACHIEVEMENT_TYPES, ACHIEVEMENT_TYPE_LABELS, safeUrl } from "@/lib/yaya-life";

export function PassportClient() {
  const toast = useToast();
  const confirm = useConfirm();
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ type: "project_completed", title: "", issuer: "", description: "", evidenceUrl: "", achievedAt: "", visibility: "private" });

  const load = useCallback(() => {
    api("/api/yaya-life/passport").then((r) => { setData(r); setErr(""); }).catch((e) => setErr(e.message));
  }, []);
  useEffect(() => { load(); }, [load]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/api/yaya-life/passport", { method: "POST", json: form });
      toast.ok("Achievement added to your passport");
      setShowAdd(false);
      setForm({ type: "project_completed", title: "", issuer: "", description: "", evidenceUrl: "", achievedAt: "", visibility: "private" });
      load();
    } catch (e: any) { toast.err(e.message); }
    setBusy(false);
  };

  const setVis = async (id: string, visibility: string) => {
    try {
      await api("/api/yaya-life/passport", { method: "PATCH", json: { id, visibility } });
      toast.ok("Visibility updated");
      load();
    } catch (e: any) { toast.err(e.message); }
  };

  const remove = async (id: string) => {
    if (!(await confirm({ title: "Remove achievement?", message: "This removes the record from your Development Passport." }))) return;
    try {
      await api(`/api/yaya-life/passport?id=${id}`, { method: "DELETE" });
      toast.ok("Removed");
      load();
    } catch (e: any) { toast.err(e.message); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.2em] text-brand">YAYA Life</p>
          <h1 className="text-3xl font-black tracking-tight">Development Passport</h1>
          <p className="mt-1 text-sm text-white/65">Your private-by-default record of learning, certifications, projects, mentorship and service.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowAdd(true)}><Plus className="h-4 w-4" />Add achievement</button>
      </div>

      {err ? <ErrorState message={err} onRetry={load} /> : !data ? <LoadingRows /> : (
        <>
          <div className="grid grid-cols-3 gap-3">
            <div className="glass p-4"><p className="text-2xl font-black text-brand">{data.summary.total}</p><p className="text-xs text-white/65">Total records</p></div>
            <div className="glass p-4"><p className="text-2xl font-black text-brand">{data.summary.verified}</p><p className="text-xs text-white/65">Verified</p></div>
            <div className="glass p-4"><p className="text-2xl font-black text-brand">{data.summary.coursesCompleted}</p><p className="text-xs text-white/65">Academy courses</p></div>
          </div>

          {data.rows.length === 0 ? <EmptyState icon={<Award className="h-8 w-8" />} title="No records in your passport yet" hint="Complete a Skills Academy course or add your own projects and certifications." /> : (
            <div className="grid gap-4 md:grid-cols-2">
              {data.rows.map((a: any) => (
                <article key={a.id} className="glass flex flex-col gap-3 p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="badge">{ACHIEVEMENT_TYPE_LABELS[a.type as keyof typeof ACHIEVEMENT_TYPE_LABELS] || a.type}</span>
                    {a.verified && <span className="badge badge-ok"><CheckCircle2 className="h-3 w-3" />Verified</span>}
                    <span className="badge capitalize">{a.visibility}</span>
                  </div>
                  <div>
                    <h2 className="font-bold">{a.title}</h2>
                    <p className="text-xs text-white/65">{[a.issuer, a.achievedAt ? new Date(a.achievedAt).toLocaleDateString("en-NG", { dateStyle: "medium" }) : ""].filter(Boolean).join(" · ")}</p>
                  </div>
                  {a.description && <p className="text-sm text-white/75">{a.description}</p>}
                  <div className="mt-auto flex flex-wrap items-center gap-2 pt-2">
                    <select className="input !w-auto !py-1 text-xs" value={a.visibility} onChange={(e) => setVis(a.id, e.target.value)}>
                      <option value="private">Private</option>
                      <option value="community">Community</option>
                      <option value="public">Public</option>
                    </select>
                    {safeUrl(a.evidenceUrl) && <a href={safeUrl(a.evidenceUrl)} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">Evidence <ExternalLink className="h-3 w-3" /></a>}
                    <button className="btn btn-ghost btn-sm ml-auto text-red-300" aria-label="Delete achievement" onClick={() => remove(a.id)}><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Add achievement">
        <form onSubmit={add} className="space-y-4">
          <div><label className="label">Type</label><select className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>{ACHIEVEMENT_TYPES.map((t) => <option key={t} value={t}>{ACHIEVEMENT_TYPE_LABELS[t]}</option>)}</select></div>
          <div><label className="label">Title *</label><input className="input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label">Issuer / organisation</label><input className="input" value={form.issuer} onChange={(e) => setForm({ ...form, issuer: e.target.value })} /></div>
            <div><label className="label">Date achieved</label><input className="input" type="date" value={form.achievedAt} onChange={(e) => setForm({ ...form, achievedAt: e.target.value })} /></div>
          </div>
          <div><label className="label">Evidence link (optional)</label><input className="input" value={form.evidenceUrl} onChange={(e) => setForm({ ...form, evidenceUrl: e.target.value })} placeholder="https://..." /></div>
          <div><label className="label">Description</label><textarea className="input min-h-20" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <div><label className="label">Visibility</label><select className="input" value={form.visibility} onChange={(e) => setForm({ ...form, visibility: e.target.value })}><option value="private">Private</option><option value="community">Community</option><option value="public">Public</option></select></div>
          <button className="btn btn-primary" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Add record</button>
        </form>
      </Modal>
    </div>
  );
}
