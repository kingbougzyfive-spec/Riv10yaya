"use client";
import { Loader2, ShieldAlert, UserPlus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { EmptyState, ErrorState, LoadingRows } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/fetcher";

export function MentorshipClient({ signedIn }: { signedIn: boolean }) {
  const toast = useToast();
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState("");
  const [showApply, setShowApply] = useState(false);
  const [reqTarget, setReqTarget] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [mentorForm, setMentorForm] = useState({ headline: "", background: "", expertise: "", format: "virtual", availability: "", capacity: 3 });
  const [reqForm, setReqForm] = useState({ goals: "", areas: "" });

  const load = useCallback(() => {
    api("/api/yaya-life/mentorship").then((r) => { setData(r); setErr(""); }).catch((e) => setErr(e.message));
  }, []);
  useEffect(() => { load(); }, [load]);

  const post = async (body: Record<string, unknown>, msg: string) => {
    setBusy(true);
    try {
      const r = await api("/api/yaya-life/mentorship", { method: "POST", json: body });
      toast.ok(msg);
      load();
      return r;
    } catch (e: any) { toast.err(e.message); return null; }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.2em] text-brand">YAYA Life</p>
          <h1 className="text-3xl font-black tracking-tight">Mentorship Programme</h1>
          <p className="mt-1 text-sm text-white/65">Structured guidance with safeguarding. No unrestricted private messaging is provided; requests involving minors require coordinator approval first.</p>
        </div>
        {signedIn && <button className="btn btn-primary" onClick={() => setShowApply(true)}><UserPlus className="h-4 w-4" />Become a mentor</button>}
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-amber-400/30 bg-amber-400/5 p-4 text-xs leading-5 text-white/80">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
        <p><b>Safeguarding policy:</b> All mentorship involving members under 18 automatically enters coordinator review before a mentor can view or accept the request.</p>
      </div>

      {err ? <ErrorState message={err} onRetry={load} /> : !data ? <LoadingRows /> : (
        <div className="space-y-8">
          <section>
            <h2 className="mb-3 text-xl font-bold">Mentors</h2>
            {data.mentors.length === 0 ? <EmptyState title="No approved mentors yet" hint="Experienced members can apply to become mentors for coordinator review." /> : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {data.mentors.map((m: any) => (
                  <article key={m.id} className="glass flex flex-col gap-3 p-5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="font-bold">{m.name}</h3>
                        <p className="text-xs text-brand">{m.headline}</p>
                      </div>
                      <span className={`badge capitalize ${m.status === "approved" ? "badge-ok" : "badge-warn"}`}>{m.status.replace(/_/g, " ")}</span>
                    </div>
                    <p className="line-clamp-3 text-sm text-white/75">{m.background}</p>
                    {m.expertise?.length > 0 && <div className="flex flex-wrap gap-1.5">{m.expertise.map((x: string) => <span key={x} className="badge">{x}</span>)}</div>}
                    <div className="mt-auto flex flex-wrap gap-2 pt-2">
                      {signedIn && m.status === "approved" && (
                        <button className="btn btn-primary btn-sm" onClick={() => setReqTarget(m)}>Request mentorship</button>
                      )}
                      {data.isCoordinator && m.status === "pending_review" && (
                        <button className="btn btn-primary btn-sm" onClick={() => post({ action: "review_mentor", mentorId: m.id, status: "approved" }, "Mentor approved")}>Approve</button>
                      )}
                      {data.isCoordinator && m.status === "approved" && (
                        <button className="btn btn-danger btn-sm" onClick={() => post({ action: "review_mentor", mentorId: m.id, status: "suspended" }, "Mentor suspended")}>Suspend</button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {data.isCoordinator && data.safeguardingQueue.length > 0 && (
            <section className="glass p-5">
              <h2 className="mb-3 font-bold text-amber-300">Safeguarding review queue ({data.safeguardingQueue.length})</h2>
              <div className="space-y-2 text-sm">
                {data.safeguardingQueue.map((r: any) => (
                  <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white/5 p-3">
                    <div>
                      <p><b>{r.menteeName}</b> → {r.mentorName}</p>
                      <p className="text-xs text-white/65">{r.goals}</p>
                    </div>
                    <div className="flex gap-2">
                      <button className="btn btn-primary btn-sm" onClick={() => post({ action: "review_safeguarding", requestId: r.id, approve: true }, "Safeguarding review approved")}>Approve (supervised)</button>
                      <button className="btn btn-danger btn-sm" onClick={() => post({ action: "review_safeguarding", requestId: r.id, approve: false }, "Request declined")}>Decline</button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {signedIn && (data.sentRequests.length > 0 || data.incomingRequests.length > 0) && (
            <section className="grid gap-4 md:grid-cols-2">
              <div className="glass p-5">
                <h2 className="mb-3 font-bold">My mentorship requests</h2>
                <div className="space-y-2 text-sm">
                  {data.sentRequests.map((r: any) => (
                    <div key={r.id} className="rounded-xl bg-white/5 p-3">
                      <div className="flex justify-between gap-2"><b>{r.mentorName}</b><span className="badge capitalize">{r.status.replace(/_/g, " ")}</span></div>
                      <p className="mt-1 text-xs text-white/70">{r.goals}</p>
                    </div>
                  ))}
                  {data.sentRequests.length === 0 && <p className="text-xs text-white/65">No requests sent.</p>}
                </div>
              </div>
              <div className="glass p-5">
                <h2 className="mb-3 font-bold">Requests for me (as mentor)</h2>
                <div className="space-y-2 text-sm">
                  {data.incomingRequests.map((r: any) => (
                    <div key={r.id} className="space-y-2 rounded-xl bg-white/5 p-3">
                      <div className="flex justify-between gap-2"><b>{r.menteeName}</b><span className="badge capitalize">{r.status.replace(/_/g, " ")}</span></div>
                      <p className="text-xs text-white/70">{r.goals}</p>
                      {r.status === "pending" && (
                        <div className="flex gap-2">
                          <button className="btn btn-primary btn-sm" onClick={() => post({ action: "respond_request", requestId: r.id, decision: "accepted" }, "Request accepted")}>Accept</button>
                          <button className="btn btn-ghost btn-sm" onClick={() => post({ action: "respond_request", requestId: r.id, decision: "declined" }, "Request declined")}>Decline</button>
                        </div>
                      )}
                    </div>
                  ))}
                  {data.incomingRequests.length === 0 && <p className="text-xs text-white/65">No incoming requests.</p>}
                </div>
              </div>
            </section>
          )}
        </div>
      )}

      <Modal open={showApply} onClose={() => setShowApply(false)} title="Apply to become a mentor">
        <form className="space-y-4" onSubmit={async (e) => {
          e.preventDefault();
          const r = await post({ action: "apply_mentor", ...mentorForm, capacity: Number(mentorForm.capacity) || 3, expertise: mentorForm.expertise.split(",").map((s) => s.trim()).filter(Boolean) }, "Mentor application submitted for review");
          if (r) setShowApply(false);
        }}>
          <div><label className="label">Headline *</label><input className="input" required value={mentorForm.headline} onChange={(e) => setMentorForm({ ...mentorForm, headline: e.target.value })} placeholder="e.g. Senior Backend Engineer" /></div>
          <div><label className="label">Background *</label><textarea className="input min-h-24" required minLength={20} value={mentorForm.background} onChange={(e) => setMentorForm({ ...mentorForm, background: e.target.value })} /></div>
          <div><label className="label">Areas of expertise (comma-separated)</label><input className="input" value={mentorForm.expertise} onChange={(e) => setMentorForm({ ...mentorForm, expertise: e.target.value })} /></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label">Format</label><select className="input" value={mentorForm.format} onChange={(e) => setMentorForm({ ...mentorForm, format: e.target.value })}><option value="virtual">Virtual</option><option value="in_person">In person</option><option value="hybrid">Hybrid</option></select></div>
            <div><label className="label">Capacity</label><input className="input" type="number" min={1} max={50} value={mentorForm.capacity} onChange={(e) => setMentorForm({ ...mentorForm, capacity: Number(e.target.value) })} /></div>
          </div>
          <button className="btn btn-primary" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Submit application</button>
        </form>
      </Modal>

      <Modal open={!!reqTarget} onClose={() => setReqTarget(null)} title={reqTarget ? `Request mentorship: ${reqTarget.name}` : "Request"}>
        <form className="space-y-4" onSubmit={async (e) => {
          e.preventDefault();
          const r = await post({ action: "request_mentorship", mentorUserId: reqTarget.userId, goals: reqForm.goals, areas: reqForm.areas.split(",").map((s) => s.trim()).filter(Boolean) }, "Mentorship request submitted");
          if (r) { setReqTarget(null); setReqForm({ goals: "", areas: "" }); }
        }}>
          <div><label className="label">Your goals *</label><textarea className="input min-h-24" required minLength={10} value={reqForm.goals} onChange={(e) => setReqForm({ ...reqForm, goals: e.target.value })} placeholder="Share what you hope to learn or achieve." /></div>
          <div><label className="label">Topics (comma-separated)</label><input className="input" value={reqForm.areas} onChange={(e) => setReqForm({ ...reqForm, areas: e.target.value })} /></div>
          <button className="btn btn-primary" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Send request</button>
        </form>
      </Modal>
    </div>
  );
}
