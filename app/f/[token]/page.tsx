"use client";
import { CheckCircle2, Circle, Loader2, LockKeyhole, Search, ShieldCheck } from "lucide-react";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ReportWizard } from "@/components/admin/ReportWizard";
import { EventRecordFields } from "@/components/event/EventRecordFields";
import { formatNaira } from "@/lib/money";
import { LogoLoader } from "@/components/ui/LogoLoader";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/fetcher";

type Info = { multi?: boolean; count?: number; state: "invalid" | "ok" | "expired" | "revoked" | "locked"; message?: string; purpose?: "monthly" | "event"; unit?: string; unitType?: string; title?: string; period?: string; month?: number | null; year?: number | null; madeBy?: string; expiresAt?: string };

export default function FillLinkPage() {
  const { token } = useParams<{ token: string }>();
  const toast = useToast();
  const base = `/api/fill/${token}`;
  const [info, setInfo] = useState<Info | null>(null);
  const [open, setOpen] = useState<boolean | null>(null); // null = checking whether this browser already entered the password
  const [f, setF] = useState({ name: "", phone: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [parish, setParish] = useState<string | null>(null); // a link shared by several parishes: the one this person is submitting for

  const load = useCallback(async () => {
    try {
      const i: Info = await api(`${base}/info`);
      setInfo(i);
      if (i.state !== "ok") return setOpen(false);
      // Already unlocked in this browser a moment ago? Then go straight to the form.
      try { await api(i.multi ? `${base}/parishes` : i.purpose === "monthly" ? `${base}/context` : `${base}/event`); setOpen(true); } catch { setOpen(false); }
    } catch (e: any) { setInfo({ state: "invalid", message: e.message }); setOpen(false); }
  }, [base]);
  useEffect(() => { load(); }, [load]);

  async function unlock(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try { await api(`${base}/unlock`, { method: "POST", json: f }); setOpen(true); }
    catch (er: any) { toast.err(er.message); await load(); }
    setBusy(false);
  }

  const shell = (children: React.ReactNode, wide = false) => (
    <main className="min-h-dvh px-4 py-8">
      <div className={`mx-auto ${wide ? "max-w-3xl" : "max-w-md"}`}>
        <p className="mb-5 flex items-center gap-2 text-sm font-semibold text-white/80"><ShieldCheck className="h-4 w-4 text-brand" aria-hidden="true" />RCCG Rivers 10 YAYA · Secure form</p>
        {children}
      </div>
    </main>
  );

  if (!info || open === null) return shell(<div className="grid min-h-[50dvh] place-items-center"><LogoLoader size={120} label="Opening your form" delayed /></div>);

  if (info.state !== "ok") {
    return shell(
      <div className="glass p-8 text-center" role="alert">
        <h1 className="text-xl font-bold">{info.state === "invalid" ? "This link isn't valid" : info.state === "locked" ? "Locked for a little while" : info.state === "expired" ? "This link has expired" : "This link was cancelled"}</h1>
        <p className="mt-2 text-sm text-white/70">{info.state === "invalid" ? "Check that you copied the whole link, or ask the person who sent it to send it again." : info.message}</p>
      </div>,
    );
  }

  if (!open) {
    return shell(
      <form onSubmit={unlock} className="glass space-y-4 p-6">
        <div>
          <LockKeyhole className="mb-3 h-8 w-8 text-brand" aria-hidden="true" />
          <h1 className="text-xl font-bold">{info.title}</h1>
          <p className="mt-1 text-sm text-white/70">For <strong>{info.unit}</strong>{info.period ? <> · {info.period}</> : null}. Sent to you by {info.madeBy}.</p>
        </div>
        <div><label className="label">Your full name</label><input className="input" required minLength={2} autoComplete="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
        <div><label className="label">Your phone number</label><input className="input" required inputMode="tel" autoComplete="tel" placeholder="0803 000 0000" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></div>
        <div><label className="label">Password</label><PasswordInput className="input" required autoComplete="off" autoCapitalize="characters" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /><p className="hint">{info.madeBy} gave you this password separately from the link.</p></div>
        <button className="btn btn-primary w-full py-3" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LockKeyhole className="h-4 w-4" />}Open the form</button>
        <p className="text-center text-xs text-white/65">Your name and number are recorded with everything you submit.</p>
      </form>,
    );
  }

  // A link shared by several parishes: first choose your parish (only this link's parishes are listed; the server checks it again on every request).
  if (info.multi && !parish) return shell(<ParishPicker base={base} token={token} purpose={info.purpose!} onPick={setParish} />, true);
  const q = info.multi && parish ? `?parish=${encodeURIComponent(parish)}` : "";
  const changer = info.multi ? <ParishBar base={base} parish={parish!} onChange={() => { try { sessionStorage.removeItem(`fl-parish-${token}`); } catch {} setParish(null); }} /> : null;

  if (info.purpose === "monthly") {
    return shell(
      <>
        {changer}
        <ReportWizard
          key={parish ?? "one"}
          endpoints={{ context: () => `${base}/context${q}`, remittance: `${base}/remittance${q}`, report: `${base}/report${q}`, evidence: `${base}/evidence${q}` }}
          fixedPeriod={{ month: info.month ?? 1, year: info.year ?? new Date().getFullYear() }}
        />
      </>,
      true,
    );
  }
  return shell(<>{changer}<EventLink key={parish ?? "one"} base={base} q={q} /></>);
}

/** Who am I submitting for, with a way back to the list (for the next parish, or if the wrong one was picked). */
function ParishBar({ base, parish, onChange }: { base: string; parish: string; onChange: () => void }) {
  const [name, setName] = useState("");
  useEffect(() => { api(`${base}/parishes`).then((d) => setName(d.parishes.find((p: any) => p.id === parish)?.name ?? "")).catch(() => {}); }, [base, parish]);
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-brand/40 bg-brand/10 px-4 py-3 text-sm">
      <p>Submitting for <strong>{name || "your parish"}</strong></p>
      <button type="button" className="btn btn-sm btn-ghost" onClick={onChange}>Change parish</button>
    </div>
  );
}

/** The list a person chooses their parish from on a shared link: only the parishes the link covers, with what each has already sent. */
function ParishPicker({ base, token, purpose, onPick }: { base: string; token: string; purpose: "monthly" | "event"; onPick: (id: string) => void }) {
  const [rows, setRows] = useState<any[] | null>(null);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    api(`${base}/parishes`).then((d) => {
      setRows(d.parishes);
      try { const saved = sessionStorage.getItem(`fl-parish-${token}`); if (saved && d.parishes.some((p: any) => p.id === saved)) onPick(saved); } catch {}
    }).catch((e) => setErr(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base]);
  if (err) return <div className="glass p-6 text-center" role="alert"><p>{err}</p></div>;
  if (!rows) return <div className="grid min-h-[40dvh] place-items-center"><LogoLoader size={104} label="Loading parishes" delayed /></div>;
  const n = q.trim().toLowerCase();
  const shown = rows.filter((r) => !n || `${r.name} ${r.area}`.toLowerCase().includes(n));
  const pick = (id: string) => { try { sessionStorage.setItem(`fl-parish-${token}`, id); } catch {} onPick(id); };
  return (
    <div className="space-y-4">
      <div className="glass space-y-2 p-5">
        <h1 className="text-xl font-bold">Choose your parish</h1>
        <p className="text-sm text-white/70">This link is shared by {rows.length} parishes. Pick <strong>your own parish</strong>, then fill in {purpose === "monthly" ? "its report and remittance" : "its record"}. Please be careful to choose the right one.</p>
        <div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/65" aria-hidden="true" /><input className="input pl-9" placeholder="Type your parish name…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search your parish" autoFocus /></div>
      </div>
      <ul className="space-y-2">
        {shown.length === 0 && <li className="glass p-5 text-center text-sm text-white/65">No parish matches. Check the spelling, or ask the person who sent you the link.</li>}
        {shown.map((r) => {
          const full = purpose === "monthly" ? r.remittance && r.report : r.record;
          return (
            <li key={r.id}>
              <button type="button" onClick={() => pick(r.id)} className="glass glass-hover flex w-full items-center justify-between gap-3 p-4 text-left">
                <span className="min-w-0"><span className="block truncate font-semibold">{r.name}</span><span className="block truncate text-xs text-white/65">{r.area}</span></span>
                <span className="flex shrink-0 flex-col items-end gap-1 text-[11px]">
                  {purpose === "monthly" ? <><span className={r.remittance ? "text-emerald-300" : "text-white/65"}>{r.remittance ? <CheckCircle2 className="mr-1 inline h-3.5 w-3.5" /> : <Circle className="mr-1 inline h-3.5 w-3.5" />}Remittance</span><span className={r.report ? "text-emerald-300" : "text-white/65"}>{r.report ? <CheckCircle2 className="mr-1 inline h-3.5 w-3.5" /> : <Circle className="mr-1 inline h-3.5 w-3.5" />}Report</span></> : <span className={r.record ? "text-emerald-300" : "text-white/65"}>{r.record ? <CheckCircle2 className="mr-1 inline h-3.5 w-3.5" /> : <Circle className="mr-1 inline h-3.5 w-3.5" />}{r.record ? "Recorded" : "Not yet"}</span>}
                  {full && <span className="badge badge-ok">All sent</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** The event record form opened from a link: the same fields the signed-in screen uses. */
function EventLink({ base, q = "" }: { base: string; q?: string }) {
  const toast = useToast();
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<any>(null);
  useEffect(() => { api(`${base}/event${q}`).then(setD).catch((e) => setErr(e.message)); }, [base, q]);
  if (err) return <div className="glass p-6 text-center" role="alert"><p>{err}</p></div>;
  if (!d) return <div className="grid min-h-[40dvh] place-items-center"><LogoLoader size={104} label="Opening the form" delayed /></div>;
  if (done) {
    return (
      <div className="glass space-y-2 p-6 text-center" role="status">
        <ShieldCheck className="mx-auto h-10 w-10 text-brand" aria-hidden="true" />
        <h1 className="text-xl font-bold">Thank you. Your record is saved.</h1>
        <p className="text-sm text-white/75">{d.unit.name}: <strong>{done.total}</strong> in total ({done.males} males, {done.females} females){d.form.collectOffering && done.offeringKobo != null ? ` · ${formatNaira(done.offeringKobo)} offering` : ""}.</p>
        <p className="text-xs text-white/65">You can close this page. If you made a mistake, open the link again and correct it.</p>
        <button className="btn btn-ghost mt-2" onClick={() => { setD({ ...d, record: done }); setDone(null); }}>Change the numbers</button>
      </div>
    );
  }
  return (
    <div className="glass space-y-4 p-6">
      <div><h1 className="text-xl font-bold">{d.form.title}</h1><p className="text-sm text-white/70">For <strong>{d.unit.name}</strong> · {new Date(d.form.eventDate).toLocaleDateString("en-NG", { dateStyle: "long" })}{d.form.venue ? ` · ${d.form.venue}` : ""}</p>{d.form.description && <p className="mt-1 text-sm text-white/65">{d.form.description}</p>}</div>
      {d.form.status !== "open" ? <p className="rounded-xl border border-amber-400/40 bg-amber-400/10 p-3 text-sm" role="alert">This form is closed, so records can't be changed any more.</p> : (
        <EventRecordFields form={d.form} initial={d.record} busy={busy} submitLabel={d.record ? "Update the record" : "Submit the record"} note={d.record ? "A record was already saved for this. Saving replaces those numbers." : undefined}
          onSubmit={async (v) => { setBusy(true); try { setDone(await api(`${base}/event${q}`, { method: "POST", json: v })); } catch (e: any) { toast.err(e.message); } setBusy(false); }} />
      )}
    </div>
  );
}
