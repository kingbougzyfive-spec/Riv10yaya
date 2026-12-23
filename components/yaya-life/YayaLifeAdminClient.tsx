"use client";
import { ArrowRight, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ErrorState, LoadingRows } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/fetcher";
import { REPORT_REASON_LABELS } from "@/lib/yaya-life";

export function YayaLifeAdminClient() {
  const toast = useToast();
  const [ov, setOv] = useState<any>(null);
  const [reports, setReports] = useState<any[]>([]);
  const [err, setErr] = useState("");

  const load = useCallback(() => {
    api("/api/yaya-life/admin/overview")
      .then((r) => {
        setOv(r);
        setErr("");
        if (r.permissions?.moderate) {
          api("/api/yaya-life/reports").then((rep) => setReports(rep.rows || [])).catch(() => {});
        }
      })
      .catch((e) => setErr(e.message));
  }, []);
  useEffect(() => { load(); }, [load]);

  const reviewReport = async (id: string, status: string, hideTarget: boolean) => {
    try {
      await api("/api/yaya-life/reports", { method: "PATCH", json: { id, status, hideTarget } });
      toast.ok("Report updated");
      load();
    } catch (e: any) { toast.err(e.message); }
  };

  if (err) return <ErrorState message={err} onRetry={load} />;
  if (!ov) return <LoadingRows />;

  const s = ov.stats;
  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-bold uppercase tracking-[.2em] text-brand">YAYA Life · Governance</p>
        <h1 className="text-3xl font-black tracking-tight">YAYA Life Admin Console</h1>
        <p className="mt-1 text-sm text-white/65">Reuses your existing Rivers 10 YAYA administrator identity, RBAC permissions, and append-only audit log.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {[
          { label: "Published profiles", value: s.profilesPublished, href: "/yaya-life/talent" },
          { label: "Opportunities pending", value: s.oppsPending, href: "/yaya-life/opportunities" },
          { label: "Opportunities live", value: s.oppsPublished, href: "/yaya-life/opportunities" },
          { label: "Businesses pending", value: s.bizPending, href: "/yaya-life/businesses" },
          { label: "Businesses live", value: s.bizPublished, href: "/yaya-life/businesses" },
          { label: "Services live", value: s.servicesPublished, href: "/yaya-life/services" },
          { label: "Courses published", value: s.coursesPublished, href: "/yaya-life/academy" },
          { label: "Mentors pending", value: s.mentorsPending, href: "/yaya-life/mentorship" },
          { label: "Safeguarding queue", value: s.safeguardingPending, href: "/yaya-life/mentorship" },
          { label: "Open reports", value: s.reportsOpen, href: "#reports" },
          { label: "Initiatives pending", value: s.volunteerPending, href: "/yaya-life/volunteering" },
          { label: "Enterprise requests", value: s.enterprisePending, href: "/yaya-life/enterprise" },
        ].map((item) => (
          <Link key={item.label} href={item.href} className="glass glass-hover p-4">
            <p className="text-2xl font-black text-brand">{item.value}</p>
            <p className="mt-1 flex items-center justify-between text-xs text-white/70">
              <span>{item.label}</span>
              <ArrowRight className="h-3 w-3 opacity-60" />
            </p>
          </Link>
        ))}
      </div>

      {ov.permissions?.moderate && (
        <section id="reports" className="glass space-y-4 p-5">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-amber-300" />
            <h2 className="text-lg font-bold">Moderation & Safeguarding Reports ({reports.length})</h2>
          </div>
          {reports.length === 0 ? (
            <p className="text-sm text-white/65">No reports in the queue.</p>
          ) : (
            <div className="space-y-3">
              {reports.map((r) => (
                <div key={r.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl bg-white/5 p-4 text-sm">
                  <div className="space-y-1">
                    <div className="flex flex-wrap gap-2">
                      <span className="badge capitalize">{r.targetType}</span>
                      <span className="badge badge-warn">{REPORT_REASON_LABELS[r.reason as keyof typeof REPORT_REASON_LABELS] || r.reason}</span>
                      <span className="badge capitalize">{r.status}</span>
                    </div>
                    <p className="text-xs text-white/65">Reported by {r.reporterName} · Target ID: {r.targetId}</p>
                    {r.details && <p className="text-white/80">{r.details}</p>}
                  </div>
                  {ov.permissions?.moderateAct && (r.status === "open" || r.status === "reviewing") && (
                    <div className="flex flex-wrap gap-2">
                      <button className="btn btn-danger btn-sm" onClick={() => reviewReport(r.id, "resolved", true)}>Resolve & hide</button>
                      <button className="btn btn-primary btn-sm" onClick={() => reviewReport(r.id, "resolved", false)}>Resolve</button>
                      <button className="btn btn-ghost btn-sm" onClick={() => reviewReport(r.id, "dismissed", false)}>Dismiss</button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
