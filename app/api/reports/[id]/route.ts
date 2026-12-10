import { z } from "zod";
import mongoose from "mongoose";
import { handle, audit } from "@/lib/api";
import { ApiError, requireApiUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { PERMS } from "@/lib/rbac";
import { activitySchema, contactSchema, FIELDS } from "@/lib/report-config";
import { areaRollup, zoneRollup } from "@/lib/rollup";
import { resolveIdentity } from "@/lib/scope";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

const reviseSchema = z.object({ contact: contactSchema, activity: z.record(z.unknown()), note: z.string().trim().max(300).optional().default("") });

/**
 * Revise a submitted report. Only the administrator responsible for that same parish, area or zone may do it.
 * The previous version (answers and contact snapshot) is appended to the report's history and never overwritten.
 * The financial side (remittance, evidence) is untouched: it has its own reviewed history.
 */
export const PATCH = handle<Ctx>(async (req, ctx) => {
  const user = await requireApiUser(PERMS.reportSubmit);
  const { id } = await ctx.params;
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, "Report not found.");
  const body = reviseSchema.parse(await req.json());
  const { Report } = await getDb();
  const r = await Report.findById(id);
  if (!r) throw new ApiError(404, "Report not found.");
  const me = await resolveIdentity(user, { zone: String(r.zone), area: r.area ? String(r.area) : undefined, parish: r.parish ? String(r.parish) : undefined });
  const mine = me && me.type === r.type && me.zone === String(r.zone) && (me.area ?? null) === (r.area ? String(r.area) : null) && (me.parish ?? null) === (r.parish ? String(r.parish) : null);
  if (!mine) throw new ApiError(403, "You can only revise your own organisation's report.");
  if (r.status === "draft") throw new ApiError(409, "This report hasn't been submitted yet.");
  if (r.status === "completed") throw new ApiError(409, "This report is marked completed. Ask your reviewer to request a revision if it needs changing.");
  const activity = activitySchema([...FIELDS[r.type as "parish"]]).parse(body.activity);

  r.history.push({ revision: r.revision ?? 1, at: r.updatedAt ?? r.submittedAt, by: r.submittedBy, byName: r.contact?.fullName, contact: r.contact, activity: r.activity, note: body.note });
  r.contact = body.contact;
  r.activity = activity;
  r.revision = (r.revision ?? 1) + 1;
  r.status = "submitted"; // back in the reviewer's queue; revision > 1 shows it was revised
  r.submittedBy = user.id as any;
  if (r.type === "area") r.rollup = await areaRollup(String(r.area), r.month, r.year);
  if (r.type === "zone") r.rollup = await zoneRollup(String(r.zone), r.month, r.year);
  r.markModified("activity"); r.markModified("rollup");
  await r.save();
  await audit(user, `report.revise.${r.type}`, `${r.reportId ?? r._id} v${r.revision}`, { note: body.note }, req);
  return { ok: true, revision: r.revision };
});

const deleteSchema = z.object({ confirm: z.literal("DELETE", { errorMap: () => ({ message: "Type DELETE to confirm." }) }), reason: z.string().trim().max(300).optional().default("") });

/**
 * Permanently deletes ONE monthly report (with its revision history) as if it was never submitted. The unit can then submit that month again.
 * Only the Super Administrator can do this. One line stays in the audit log (who deleted what, when).
 * Area and zone reports that were already submitted keep the totals they were submitted with; delete and resubmit them if they must change.
 */
export const DELETE = handle<Ctx>(async (req, ctx) => {
  const user = await requireApiUser(PERMS.recordDelete);
  const { id } = await ctx.params;
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, "Report not found.");
  const i = deleteSchema.parse(await req.json().catch(() => ({})));
  const { Report } = await getDb();
  const r: any = await Report.findById(id).lean();
  if (!r) throw new ApiError(404, "Report not found.");
  await Report.collection.deleteOne({ _id: r._id }); // straight to the collection: the model refuses to delete submitted reports, and this one Super Administrator action is the only exception
  const unit = r.names?.parish ?? r.names?.area ?? r.names?.zone ?? "Unit";
  await audit(user, "report.delete", `${unit} · ${r.type} report ${r.month}/${r.year}`, { entity: "report", entityId: String(r._id), reason: i.reason || undefined, before: { reportId: r.reportId, type: r.type, month: r.month, year: r.year, status: r.status, revisions: (r.history ?? []).length } }, req);
  return { ok: true };
});
