"use client";
import { Loader2, Trash2 } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/fetcher";

/**
 * A deliberately careful "delete permanently" control for the Super Administrator. Nothing happens until the person types DELETE,
 * and the panel says plainly what will and will not disappear.
 */
export function DeleteRecord({ url, what, willRemove, onDeleted }: { url: string; what: string; willRemove: string; onDeleted: () => void }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  async function go() {
    setBusy(true);
    try { await api(url, { method: "DELETE", json: { confirm: "DELETE", reason } }); toast.ok("Deleted permanently."); onDeleted(); }
    catch (e: any) { toast.err(e.message); setBusy(false); }
  }
  if (!open) return <div className="border-t border-white/10 pt-4"><button type="button" className="btn btn-sm btn-ghost text-red-300 hover:bg-red-500/10" onClick={() => setOpen(true)}><Trash2 className="h-4 w-4" />Delete permanently…</button></div>;
  return (
    <div className="space-y-3 rounded-2xl border border-red-400/40 bg-red-500/10 p-4" role="alertdialog" aria-labelledby="del-title">
      <p id="del-title" className="font-bold text-red-200">Delete {what} permanently?</p>
      <ul className="list-disc space-y-1 pl-5 text-xs text-white/80">
        <li>{willRemove} It will disappear from every screen, total, report and export, and <strong>this cannot be undone</strong>.</li>
        <li>The parish or unit will be able to submit that month again.</li>
        <li>One line stays in the Audit Log (who deleted it and when), so every administrator stays accountable.</li>
      </ul>
      <div><label className="label" htmlFor="del-reason">Reason <span className="font-normal text-white/65">(optional, kept in the audit line)</span></label><input id="del-reason" className="input" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Test entry, or submitted for the wrong month" /></div>
      <div><label className="label" htmlFor="del-type">Type <strong>DELETE</strong> to confirm</label><input id="del-type" className="input" autoComplete="off" autoCapitalize="characters" value={typed} onChange={(e) => setTyped(e.target.value)} /></div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-sm bg-red-600 font-bold text-white hover:bg-red-500 disabled:opacity-40" disabled={typed !== "DELETE" || busy} onClick={go}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}Delete permanently</button>
        <button type="button" className="btn btn-sm btn-ghost" disabled={busy} onClick={() => { setOpen(false); setTyped(""); }}>Keep it</button>
      </div>
    </div>
  );
}
