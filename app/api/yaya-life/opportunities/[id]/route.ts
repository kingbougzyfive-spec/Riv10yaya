import { z } from "zod";
import { audit, handle } from "@/lib/api";
import { ApiError, getUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { can } from "@/lib/rbac";
import { safeUrl } from "@/lib/yaya-life";
import { assertYayaLifeModule, optionalSafeUrl, requireObjectId, requireYayaLifeApi } from "@/lib/yaya-life-server";

export const dynamic = "force-dynamic";

export const GET = handle(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  assertYayaLifeModule("opportunities");
  const { id } = await ctx.params;
  const oid = requireObjectId(id, "opportunity");
  const db = await getDb();
  const o = await db.Opportunity.findById(oid).lean<any>();
  if (!o) throw new ApiError(404, "Opportunity not found.");

  const user = await getUser();
  const isManager = !!user && can(user.role, "yayaLifeOpportunities");
  if (o.status !== "published" && !isManager && String(o.submittedBy) !== user?.id) {
    throw new ApiError(404, "Opportunity not found.");
  }

  const [saved, app] = user
    ? await Promise.all([
        db.SavedOpportunity.exists({ userId: user.id, opportunityId: oid }),
        db.OpportunityApplication.findOne({ userId: user.id, opportunityId: oid }).lean<any>(),
      ])
    : [null, null];

  return {
    opportunity: {
      id: String(o._id),
      slug: o.slug,
      title: o.title,
      organisation: o.organisation,
      category: o.category,
      location: o.location,
      workMode: o.workMode,
      description: o.description,
      eligibility: o.eligibility,
      qualifications: o.qualifications,
      deadline: o.deadline,
      applicationUrl: o.applicationUrl || "",
      internalApplyEnabled: !!o.internalApplyEnabled,
      contactEmail: o.contactEmail || "",
      status: o.status,
      verified: !!o.verified,
      publishedAt: o.publishedAt,
      updatedAt: o.updatedAt,
      saved: !!saved,
      application: app ? { id: String(app._id), status: app.status, coverNote: app.coverNote, createdAt: app.createdAt } : null,
    },
  };
});

const patchSchema = z
  .object({
    status: z.enum(["draft", "pending_review", "published", "archived"]).optional(),
    verified: z.boolean().optional(),
    internalApplyEnabled: z.boolean().optional(),
  })
  .strict();

export const PATCH = handle(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireYayaLifeApi("yayaLifeOpportunities", "opportunities");
  const { id } = await ctx.params;
  const oid = requireObjectId(id, "opportunity");
  const data = patchSchema.parse(await req.json());
  const { Opportunity } = await getDb();
  const o = await Opportunity.findById(oid);
  if (!o) throw new ApiError(404, "Opportunity not found.");

  if (data.status !== undefined) {
    o.status = data.status;
    if (data.status === "published" && !o.publishedAt) o.publishedAt = new Date();
  }
  if (data.verified !== undefined) {
    o.verified = data.verified;
    o.verifiedBy = data.verified ? user.id : undefined;
    o.verifiedAt = data.verified ? new Date() : undefined;
  }
  if (data.internalApplyEnabled !== undefined) o.internalApplyEnabled = data.internalApplyEnabled;
  await o.save();
  await audit(user, "yaya_life.opportunity_update", o.title, { entity: "opportunity", entityId: oid, after: data }, req);
  return { ok: true };
});

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("toggle_save") }),
  z.object({
    action: z.literal("apply"),
    coverNote: z.string().trim().min(10).max(2000),
    portfolioUrl: optionalSafeUrl,
  }),
]);

export const POST = handle(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireYayaLifeApi("yayaLifeProfile", "opportunities");
  const { id } = await ctx.params;
  const oid = requireObjectId(id, "opportunity");
  const payload = actionSchema.parse(await req.json());
  const db = await getDb();
  const o = await db.Opportunity.findOne({ _id: oid, status: "published" }).lean<any>();
  if (!o) throw new ApiError(404, "Opportunity not found.");

  if (payload.action === "toggle_save") {
    const exists = await db.SavedOpportunity.findOne({ userId: user.id, opportunityId: oid });
    if (exists) {
      await exists.deleteOne();
      return { ok: true, saved: false };
    }
    await db.SavedOpportunity.create({ userId: user.id, opportunityId: oid });
    return { ok: true, saved: true };
  }

  if (!o.internalApplyEnabled) throw new ApiError(400, "Please apply using the external application link for this opportunity.");
  if (o.deadline && new Date(o.deadline).getTime() < Date.now()) throw new ApiError(400, "The application deadline for this opportunity has passed.");
  const app = await db.OpportunityApplication.findOneAndUpdate(
    { userId: user.id, opportunityId: oid },
    { $setOnInsert: { userId: user.id, opportunityId: oid, coverNote: payload.coverNote, portfolioUrl: safeUrl(payload.portfolioUrl), status: "submitted" } },
    { upsert: true, new: true },
  );
  await audit(user, "yaya_life.opportunity_apply", o.title, { entity: "opportunity_application", entityId: String(app._id) }, req);
  return { ok: true, id: String(app._id), status: app.status };
});
