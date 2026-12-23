import { z } from "zod";
import { audit, handle } from "@/lib/api";
import { ApiError } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { can } from "@/lib/rbac";
import { REPORT_REASONS } from "@/lib/yaya-life";
import { requireObjectId, requireYayaLifeApi, userNamesMap } from "@/lib/yaya-life-server";

export const dynamic = "force-dynamic";

export const GET = handle(async () => {
  await requireYayaLifeApi("yayaLifeModerate");
  const db = await getDb();
  const rows = await db.CommunityReport.find().sort({ createdAt: -1 }).limit(100).lean<any[]>();
  const names = await userNamesMap(rows.map((r) => r.reporterId));
  return {
    rows: rows.map((r) => ({
      id: String(r._id),
      reporterName: names.get(String(r.reporterId)) || "Member",
      targetType: r.targetType,
      targetId: r.targetId,
      reason: r.reason,
      details: r.details || "",
      status: r.status,
      resolutionNote: r.resolutionNote || "",
      createdAt: r.createdAt,
    })),
  };
});

const createSchema = z
  .object({
    targetType: z.enum(["post", "comment", "opportunity", "business", "service", "mentor", "profile"]),
    targetId: z.string().trim().min(1).max(80),
    reason: z.enum(REPORT_REASONS),
    details: z.string().trim().max(1500).optional().default(""),
  })
  .strict();

export const POST = handle(async (req) => {
  const user = await requireYayaLifeApi("yayaLifeProfile");
  const data = createSchema.parse(await req.json());
  const { CommunityReport } = await getDb();
  const doc = await CommunityReport.create({
    reporterId: user.id,
    ...data,
    status: "open",
  });
  await audit(user, "yaya_life.report_submit", `${data.targetType}:${data.targetId}`, { entity: "community_report", entityId: String(doc._id), after: { reason: data.reason } }, req);
  return { ok: true, id: String(doc._id) };
});

const resolveSchema = z
  .object({
    id: z.string(),
    status: z.enum(["reviewing", "resolved", "dismissed"]),
    resolutionNote: z.string().trim().max(800).optional().default(""),
    hideTarget: z.boolean().optional().default(false),
  })
  .strict();

export const PATCH = handle(async (req) => {
  const user = await requireYayaLifeApi("yayaLifeModerateAct");
  const data = resolveSchema.parse(await req.json());
  const oid = requireObjectId(data.id, "report");
  const db = await getDb();
  const rep = await db.CommunityReport.findById(oid);
  if (!rep) throw new ApiError(404, "Report not found.");
  rep.status = data.status;
  rep.resolutionNote = data.resolutionNote;
  rep.reviewedBy = user.id;
  rep.reviewedAt = new Date();
  await rep.save();

  if (data.hideTarget) {
    if (rep.targetType === "post" && can(user.role, "yayaLifeModerateAct")) {
      await db.CommunityPost.updateOne({ _id: rep.targetId }, { $set: { status: "hidden" } });
    } else if (rep.targetType === "comment" && can(user.role, "yayaLifeModerateAct")) {
      await db.CommunityComment.updateOne({ _id: rep.targetId }, { $set: { status: "hidden" } });
    } else if (rep.targetType === "opportunity" && can(user.role, "yayaLifeOpportunities")) {
      await db.Opportunity.updateOne({ _id: rep.targetId }, { $set: { status: "archived" } });
    } else if (rep.targetType === "business" && can(user.role, "yayaLifeDirectory")) {
      await db.BusinessProfile.updateOne({ _id: rep.targetId }, { $set: { status: "archived" } });
    } else if (rep.targetType === "service" && can(user.role, "yayaLifeDirectory")) {
      await db.ServiceListing.updateOne({ _id: rep.targetId }, { $set: { status: "paused" } });
    } else if (rep.targetType === "mentor" && can(user.role, "yayaLifeMentorship")) {
      await db.MentorProfile.updateOne({ _id: rep.targetId }, { $set: { status: "suspended" } });
    }
  }
  await audit(user, "yaya_life.report_review", oid, { entity: "community_report", entityId: oid, after: data }, req);
  return { ok: true };
});
