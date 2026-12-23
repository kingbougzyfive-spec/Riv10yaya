"use client";
import { Briefcase, Handshake, Loader2, Plus, Rocket, ShieldAlert } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { EmptyState, ErrorState, LoadingRows } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/fetcher";
import { formatNaira } from "@/lib/money";
import { ENTERPRISE_CATEGORIES } from "@/lib/yaya-life";

export function EnterpriseClient() {
  const toast = useToast();
  const [data, setData] = useState<any>(null);
  const [matches, setMatches] = useState<any[]>([]);
  const [skillQuery, setSkillQuery] = useState("");
  const [err, setErr] = useState("");
  const [tab, setTab] = useState<"requests" | "projects" | "partnerships" | "records" | "talent">("requests");
  const [showReq, setShowReq] = useState(false);
  const [showPart, setShowPart] = useState(false);
  const [showRec, setShowRec] = useState(false);
  const [propTarget, setPropTarget] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  const [reqForm, setReqForm] = useState({ organisationName: "", title: "", description: "", scope: "", deliverables: "", category: "Website development", requiredSkills: "", budgetMinNaira: 0, budgetMaxNaira: 0, timeline: "", contactEmail: "" });
  const [propForm, setPropForm] = useState({ solution: "", timeline: "", proposedAmountNaira: 0, portfolioUrl: "", teamSummary: "" });
  const [partForm, setPartForm] = useState({ organisationName: "", contactName: "", contactEmail: "", type: "partnership", title: "", description: "", proposedValueNaira: 0 });
  const [recForm, setRecForm] = useState({ kind: "budget", reference: "", description: "", amountNaira: 0, status: "draft" });

  const load = useCallback(() => {
    api("/api/enterprise").then((r) => { setData(r); setErr(""); }).catch((e) => setErr(e.message));
  }, []);
  useEffect(() => { load(); }, [load]);

  const act = async (body: Record<string, unknown>, msg: string) => {
    setBusy(true);
    try {
      await api("/api/enterprise", { method: "POST", json: body });
      toast.ok(msg);
      load();
      return true;
    } catch (e: any) { toast.err(e.message); return false; }
    finally { setBusy(false); }
  };

  const searchTalent = async () => {
    try {
      const r = await api(`/api/enterprise/talent-match?skill=${encodeURIComponent(skillQuery)}`);
      setMatches(r.matches || []);
    } catch (e: any) { toast.err(e.message); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.2em] text-brand">YAYA Life · Enterprise</p>
          <h1 className="text-3xl font-black tracking-tight">Enterprise & Commercial Projects</h1>
          <p className="mt-1 text-sm text-white/65">Project requests, proposals, milestones, partnerships and commercial records — strictly separate from church finance.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-primary btn-sm" onClick={() => setShowReq(true)}><Plus className="h-3.5 w-3.5" />Submit project request</button>
          <button className="btn btn-ghost btn-sm" onClick={() => setShowPart(true)}><Handshake className="h-3.5 w-3.5" />Partnership proposal</button>
        </div>
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-brand/25 bg-brand/5 p-4 text-xs leading-5 text-white/80">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
        <p><b>Financial separation:</b> Enterprise commercial records are stored separately in integer kobo and are never mixed with offerings, tithes, remittances, parish contributions, or church levies. No wallets, escrow or payment processing are enabled.</p>
      </div>

      {err ? <ErrorState message={err} onRetry={load} /> : !data ? <LoadingRows /> : (
        <div className="space-y-5">
          <div className="glass flex gap-1 overflow-x-auto p-1">
            <button className={`whitespace-nowrap rounded-xl px-4 py-2 text-xs font-semibold ${tab === "requests" ? "bg-brand/20 text-brand" : "text-white/70 hover:text-white"}`} onClick={() => setTab("requests")}>Project requests ({data.requests.length})</button>
            <button className={`whitespace-nowrap rounded-xl px-4 py-2 text-xs font-semibold ${tab === "projects" ? "bg-brand/20 text-brand" : "text-white/70 hover:text-white"}`} onClick={() => setTab("projects")}>Projects ({data.projects.length})</button>
            <button className={`whitespace-nowrap rounded-xl px-4 py-2 text-xs font-semibold ${tab === "partnerships" ? "bg-brand/20 text-brand" : "text-white/70 hover:text-white"}`} onClick={() => setTab("partnerships")}>Partnerships ({data.partnerships.length})</button>
            {data.isEnterpriseAdmin && (
              <>
                <button className={`whitespace-nowrap rounded-xl px-4 py-2 text-xs font-semibold ${tab === "records" ? "bg-brand/20 text-brand" : "text-white/70 hover:text-white"}`} onClick={() => setTab("records")}>Commercial records</button>
                <button className={`whitespace-nowrap rounded-xl px-4 py-2 text-xs font-semibold ${tab === "talent" ? "bg-brand/20 text-brand" : "text-white/70 hover:text-white"}`} onClick={() => setTab("talent")}>Talent matching</button>
              </>
            )}
          </div>

          {tab === "requests" && (
            data.requests.length === 0 ? <EmptyState icon={<Rocket className="h-7 w-7" />} title="No project requests yet" hint="Submit a project request to begin review." /> : (
              <div className="grid gap-4 md:grid-cols-2">
                {data.requests.map((r: any) => (
                  <article key={r.id} className="glass flex flex-col gap-3 p-5">
                    <div className="flex flex-wrap gap-2">
                      <span className="badge">{r.category}</span>
                      <span className="badge capitalize">{r.status.replace(/_/g, " ")}</span>
                    </div>
                    <div>
                      <h2 className="font-bold">{r.title}</h2>
                      <p className="text-xs text-white/65">{r.organisationName}{r.timeline ? ` · ${r.timeline}` : ""}</p>
                    </div>
                    <p className="line-clamp-3 text-sm text-white/75">{r.description}</p>
                    {(r.budgetMinKobo > 0 || r.budgetMaxKobo > 0) && (
                      <p className="text-xs font-semibold text-accent">Budget: {formatNaira(r.budgetMinKobo)} – {formatNaira(r.budgetMaxKobo)}</p>
                    )}
                    <div className="mt-auto flex flex-wrap gap-2 pt-2">
                      {r.status === "open_for_proposals" && <button className="btn btn-primary btn-sm" onClick={() => setPropTarget(r)}>Submit proposal</button>}
                      {data.isEnterpriseAdmin && r.status === "submitted" && (
                        <button className="btn btn-primary btn-sm" onClick={() => act({ action: "review_request", requestId: r.id, status: "open_for_proposals" }, "Opened for proposals")}>Open for proposals</button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )
          )}

          {tab === "projects" && (
            data.projects.length === 0 ? <EmptyState icon={<Briefcase className="h-7 w-7" />} title="No assigned enterprise projects yet" /> : (
              <div className="grid gap-4 md:grid-cols-2">
                {data.projects.map((p: any) => (
                  <article key={p.id} className="glass space-y-2 p-5">
                    <div className="flex flex-wrap gap-2"><span className="badge">{p.category}</span><span className="badge capitalize">{p.status.replace(/_/g, " ")}</span></div>
                    <h2 className="font-bold">{p.title}</h2>
                    <p className="text-sm text-white/75">{p.description}</p>
                    {p.contractValueKobo > 0 && <p className="text-xs font-semibold text-accent">Contract value: {formatNaira(p.contractValueKobo)}</p>}
                  </article>
                ))}
              </div>
            )
          )}

          {tab === "partnerships" && (
            data.partnerships.length === 0 ? <EmptyState title="No partnership proposals yet" /> : (
              <div className="grid gap-4 md:grid-cols-2">
                {data.partnerships.map((p: any) => (
                  <article key={p.id} className="glass space-y-2 p-5">
                    <div className="flex flex-wrap gap-2"><span className="badge capitalize">{p.type}</span><span className="badge capitalize">{p.status}</span></div>
                    <h2 className="font-bold">{p.title}</h2>
                    <p className="text-xs text-white/65">{p.organisationName} · {p.contactName}</p>
                    <p className="text-sm text-white/75">{p.description}</p>
                    {p.proposedValueKobo > 0 && <p className="text-xs font-semibold text-accent">Proposed value: {formatNaira(p.proposedValueKobo)}</p>}
                    {data.isEnterpriseAdmin && p.status === "submitted" && (
                      <div className="flex gap-2 pt-2">
                        <button className="btn btn-primary btn-sm" onClick={() => act({ action: "review_partnership", partnershipId: p.id, status: "approved" }, "Partnership approved")}>Approve</button>
                        <button className="btn btn-danger btn-sm" onClick={() => act({ action: "review_partnership", partnershipId: p.id, status: "declined" }, "Partnership declined")}>Decline</button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )
          )}

          {tab === "records" && data.isEnterpriseAdmin && (
            <div className="space-y-4">
              {data.commercialTotals && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="glass p-4"><p className="text-xs text-white/65">Budgets</p><p className="text-lg font-black text-brand">{formatNaira(data.commercialTotals.budgetKobo)}</p></div>
                  <div className="glass p-4"><p className="text-xs text-white/65">Invoiced</p><p className="text-lg font-black text-accent">{formatNaira(data.commercialTotals.invoicedKobo)}</p></div>
                  <div className="glass p-4"><p className="text-xs text-white/65">Confirmed receipts</p><p className="text-lg font-black text-emerald-300">{formatNaira(data.commercialTotals.confirmedKobo)}</p></div>
                  <div className="glass p-4"><p className="text-xs text-white/65">Expenses</p><p className="text-lg font-black text-white">{formatNaira(data.commercialTotals.expenseKobo)}</p></div>
                </div>
              )}
              <button className="btn btn-primary btn-sm" onClick={() => setShowRec(true)}><Plus className="h-3.5 w-3.5" />Add commercial record</button>
              <div className="glass space-y-2 p-4 text-sm">
                {data.commercialRecords.map((r: any) => (
                  <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/5 p-3">
                    <div>
                      <p className="font-semibold">{r.reference} — {r.description}</p>
                      <p className="text-xs text-white/65 capitalize">{r.kind.replace(/_/g, " ")} · {r.status}</p>
                    </div>
                    <p className="font-mono font-bold text-accent">{formatNaira(r.amountKobo)}</p>
                  </div>
                ))}
                {data.commercialRecords.length === 0 && <p className="text-xs text-white/65">No commercial records recorded yet.</p>}
              </div>
            </div>
          )}

          {tab === "talent" && data.isEnterpriseAdmin && (
            <div className="space-y-4">
              <div className="glass flex flex-wrap gap-2 p-4">
                <input className="input flex-1" placeholder="Match by skill (e.g. React, Design, Accounting)" value={skillQuery} onChange={(e) => setSkillQuery(e.target.value)} />
                <button className="btn btn-primary" onClick={searchTalent}>Find talent</button>
              </div>
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {matches.map((m) => (
                  <div key={m.id} className="glass space-y-2 p-4 text-sm">
                    <p className="font-bold">{m.displayName}</p>
                    <p className="text-xs text-brand">{m.headline}</p>
                    <div className="flex flex-wrap gap-1">{m.skills.slice(0, 6).map((s: string) => <span key={s} className="badge">{s}</span>)}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <Modal open={showReq} onClose={() => setShowReq(false)} title="Submit project request" wide>
        <form className="space-y-4" onSubmit={async (e) => {
          e.preventDefault();
          const r = await act({ action: "submit_request", ...reqForm, requiredSkills: reqForm.requiredSkills.split(",").map((s) => s.trim()).filter(Boolean), budgetMinNaira: Number(reqForm.budgetMinNaira) || 0, budgetMaxNaira: Number(reqForm.budgetMaxNaira) || 0 }, "Project request submitted");
          if (r) setShowReq(false);
        }}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label">Organisation *</label><input className="input" required value={reqForm.organisationName} onChange={(e) => setReqForm({ ...reqForm, organisationName: e.target.value })} /></div>
            <div><label className="label">Project title *</label><input className="input" required value={reqForm.title} onChange={(e) => setReqForm({ ...reqForm, title: e.target.value })} /></div>
            <div><label className="label">Category</label><select className="input" value={reqForm.category} onChange={(e) => setReqForm({ ...reqForm, category: e.target.value })}>{ENTERPRISE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
            <div><label className="label">Timeline</label><input className="input" value={reqForm.timeline} onChange={(e) => setReqForm({ ...reqForm, timeline: e.target.value })} placeholder="e.g. 6 weeks" /></div>
            <div><label className="label">Budget min (NGN)</label><input className="input" type="number" min={0} value={reqForm.budgetMinNaira} onChange={(e) => setReqForm({ ...reqForm, budgetMinNaira: Number(e.target.value) })} /></div>
            <div><label className="label">Budget max (NGN)</label><input className="input" type="number" min={0} value={reqForm.budgetMaxNaira} onChange={(e) => setReqForm({ ...reqForm, budgetMaxNaira: Number(e.target.value) })} /></div>
          </div>
          <div><label className="label">Description *</label><textarea className="input min-h-24" required minLength={10} value={reqForm.description} onChange={(e) => setReqForm({ ...reqForm, description: e.target.value })} /></div>
          <div><label className="label">Required skills (comma-separated)</label><input className="input" value={reqForm.requiredSkills} onChange={(e) => setReqForm({ ...reqForm, requiredSkills: e.target.value })} /></div>
          <button className="btn btn-primary" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Submit request</button>
        </form>
      </Modal>

      <Modal open={showPart} onClose={() => setShowPart(false)} title="Partnership / sponsorship proposal" wide>
        <form className="space-y-4" onSubmit={async (e) => {
          e.preventDefault();
          const r = await act({ action: "submit_partnership", ...partForm, proposedValueNaira: Number(partForm.proposedValueNaira) || 0 }, "Proposal submitted");
          if (r) setShowPart(false);
        }}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label">Organisation *</label><input className="input" required value={partForm.organisationName} onChange={(e) => setPartForm({ ...partForm, organisationName: e.target.value })} /></div>
            <div><label className="label">Contact name *</label><input className="input" required value={partForm.contactName} onChange={(e) => setPartForm({ ...partForm, contactName: e.target.value })} /></div>
            <div><label className="label">Type</label><select className="input" value={partForm.type} onChange={(e) => setPartForm({ ...partForm, type: e.target.value })}><option value="partnership">Partnership</option><option value="sponsorship">Sponsorship</option><option value="corporate">Corporate engagement</option><option value="grant">Grant</option></select></div>
            <div><label className="label">Proposed value (NGN)</label><input className="input" type="number" min={0} value={partForm.proposedValueNaira} onChange={(e) => setPartForm({ ...partForm, proposedValueNaira: Number(e.target.value) })} /></div>
          </div>
          <div><label className="label">Title *</label><input className="input" required value={partForm.title} onChange={(e) => setPartForm({ ...partForm, title: e.target.value })} /></div>
          <div><label className="label">Description *</label><textarea className="input min-h-24" required minLength={10} value={partForm.description} onChange={(e) => setPartForm({ ...partForm, description: e.target.value })} /></div>
          <button className="btn btn-primary" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Submit proposal</button>
        </form>
      </Modal>

      <Modal open={!!propTarget} onClose={() => setPropTarget(null)} title={propTarget ? `Proposal: ${propTarget.title}` : "Proposal"}>
        <form className="space-y-4" onSubmit={async (e) => {
          e.preventDefault();
          const r = await act({ action: "submit_proposal", requestId: propTarget.id, ...propForm, proposedAmountNaira: Number(propForm.proposedAmountNaira) || 0 }, "Proposal submitted");
          if (r) setPropTarget(null);
        }}>
          <div><label className="label">Proposed solution *</label><textarea className="input min-h-24" required minLength={10} value={propForm.solution} onChange={(e) => setPropForm({ ...propForm, solution: e.target.value })} /></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label">Timeline</label><input className="input" value={propForm.timeline} onChange={(e) => setPropForm({ ...propForm, timeline: e.target.value })} /></div>
            <div><label className="label">Proposed amount (NGN)</label><input className="input" type="number" min={0} value={propForm.proposedAmountNaira} onChange={(e) => setPropForm({ ...propForm, proposedAmountNaira: Number(e.target.value) })} /></div>
          </div>
          <div><label className="label">Portfolio URL</label><input className="input" value={propForm.portfolioUrl} onChange={(e) => setPropForm({ ...propForm, portfolioUrl: e.target.value })} placeholder="https://..." /></div>
          <button className="btn btn-primary" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Submit proposal</button>
        </form>
      </Modal>

      <Modal open={showRec} onClose={() => setShowRec(false)} title="Add Enterprise commercial record">
        <form className="space-y-4" onSubmit={async (e) => {
          e.preventDefault();
          const r = await act({ action: "record_commercial", ...recForm, amountNaira: Number(recForm.amountNaira) || 0 }, "Commercial record saved");
          if (r) setShowRec(false);
        }}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label">Kind</label><select className="input" value={recForm.kind} onChange={(e) => setRecForm({ ...recForm, kind: e.target.value })}><option value="budget">Budget</option><option value="invoice">Invoice</option><option value="payment_confirmation">Payment confirmation</option><option value="expense">Expense</option></select></div>
            <div><label className="label">Status</label><select className="input" value={recForm.status} onChange={(e) => setRecForm({ ...recForm, status: e.target.value })}><option value="draft">Draft</option><option value="issued">Issued</option><option value="confirmed">Confirmed</option><option value="settled">Settled</option><option value="void">Void</option></select></div>
            <div><label className="label">Reference *</label><input className="input" required value={recForm.reference} onChange={(e) => setRecForm({ ...recForm, reference: e.target.value })} /></div>
            <div><label className="label">Amount (NGN) *</label><input className="input" type="number" min={0} required value={recForm.amountNaira} onChange={(e) => setRecForm({ ...recForm, amountNaira: Number(e.target.value) })} /></div>
          </div>
          <div><label className="label">Description *</label><input className="input" required value={recForm.description} onChange={(e) => setRecForm({ ...recForm, description: e.target.value })} /></div>
          <button className="btn btn-primary" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Save record</button>
        </form>
      </Modal>
    </div>
  );
}
