"use client";
import { CheckCircle2, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/fetcher";
import { cn } from "@/lib/cn";

export type PendingUpdates = { zones: number; areas: number; parishes: number; total: number };

/**
 * Visible update button for the official Rivers Province 10 structure list.
 * Active and highlighted ONLY when there are missing zones, areas or parishes to add;
 * disabled ("Up to date") when there is no new update.
 */
export function StructureUpdateButton({
  initial,
  onDone,
  className,
}: {
  initial?: PendingUpdates | null;
  onDone?: () => void | Promise<void>;
  className?: string;
}) {
  const toast = useToast();
  const router = useRouter();
  const [pending, setPending] = useState<PendingUpdates | null>(initial ?? null);
  const [checking, setChecking] = useState(!initial);
  const [syncing, setSyncing] = useState(false);

  const check = useCallback(async () => {
    setChecking(true);
    try {
      const r = await api<PendingUpdates>("/api/org/import");
      setPending(r);
    } catch {
      // Leave current state untouched on transient read errors
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    if (!initial) check();
  }, [initial, check]);

  const hasUpdate = (pending?.total ?? 0) > 0;

  async function runUpdate() {
    if (!hasUpdate || syncing) return;
    setSyncing(true);
    try {
      const r = await api("/api/org/import", { method: "POST" });
      const added = (r.zones || 0) + (r.areas || 0) + (r.parishes || 0);
      toast.ok(
        added === 0
          ? "Already up to date. Nothing was missing."
          : `Added ${r.zones} zone${r.zones === 1 ? "" : "s"}, ${r.areas} area${r.areas === 1 ? "" : "s"} and ${r.parishes} parish${r.parishes === 1 ? "" : "es"}.`,
      );
      await check();
      if (onDone) await onDone();
      router.refresh();
    } catch (e: any) {
      toast.err(e.message);
    } finally {
      setSyncing(false);
    }
  }

  const tip = hasUpdate
    ? `Update available: ${pending!.zones} zone${pending!.zones === 1 ? "" : "s"}, ${pending!.areas} area${pending!.areas === 1 ? "" : "s"}, ${pending!.parishes} parish${pending!.parishes === 1 ? "" : "es"} missing from the official list.`
    : "No new official structure updates available.";

  return (
    <button
      type="button"
      onClick={runUpdate}
      disabled={syncing || checking || !hasUpdate}
      title={tip}
      aria-label={tip}
      className={cn(
        "btn",
        hasUpdate
          ? "btn-primary shadow-md shadow-brand/20"
          : "btn-ghost cursor-not-allowed opacity-60",
        className,
      )}
    >
      {syncing || checking ? (
        <RefreshCw className="h-4 w-4 animate-spin" />
      ) : hasUpdate ? (
        <RefreshCw className="h-4 w-4" />
      ) : (
        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
      )}
      <span>
        {syncing
          ? "Updating…"
          : checking
            ? "Checking updates…"
            : hasUpdate
              ? `Update available (${pending!.total})`
              : "Up to date"}
      </span>
    </button>
  );
}
