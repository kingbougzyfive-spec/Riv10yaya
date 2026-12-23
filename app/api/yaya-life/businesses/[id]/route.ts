import { z } from "zod";
import { audit, handle } from "@/lib/api";
import { ApiError, getUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { can } from "@/lib/rbac";
import { cleanTags, safeUrl } from "@/lib/yaya-life";
import { assertYayaLifeModule, optionalSafeUrl, requireObjectId, requireYayaLifeApi } from "@/lib/yaya-life-server";

export const dynamic = "force-dynamic";

export const GET = handle(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  assertYayaLifeModule("businesses");
  const { id } = await ctx.params;
  const oid = requireObjectId(id, "business");
  const { BusinessProfile } = await getDb();
  const b = await BusinessProfile.findById(oid).lean<any>();
  if (!b) throw new ApiError(404, "Business not found.");
  const user = await getUser();
  const isOwner = !!user && String(b.ownerId) === user.id;
  const isManager = !!user && can(user.role, "yayaLifeDirectory");
  if (b.status !== "published" && !isOwner && !isManager) throw new ApiError(404, "Business not found.");
  return {
    business: {
      id: String(b._id),
      name: b.name,
      description: b.description,
      category: b.category,
      location: b.location,
      services: b.services || [],
      websiteUrl: b.websiteUrl || "",
      socialLinks: b.socialLinks || {},
      publicContact: b.publicContact || "",
      operatingStatus: b.operatingStatus,
      status: b.status,
      verificationTier: b.verificationTier,
      isOwner,
      canManage: isManager,
    },
  };
});

const patchSchema = z
  .object({
    name: z.string().trim().min(2).max(140).optional(),
    description: z.string().trim().min(10).max(2500).optional(),
    location: z.string().trim().max(140).optional(),
    services: z.array(z.string().trim().min(1).max(100)).max(20).optional(),
    websiteUrl: optionalSafeUrl.optional(),
    publicContact: z.string().trim().max(200).optional(),
    operatingStatus: z.enum(["active", "paused", "closed"]).optional(),
    // Admin-only fields:
    status: z.enum(["draft", "pending_review", "published", "archived"]).optional(),
    verificationTier: z.enum(["member_submitted", "reviewed", "verified", "official_partner"]).optional(),
  })
  .strict();

export const PATCH = handle(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireYayaLifeApi("yayaLifeProfile", "businesses");
  const { id } = await ctx.params;
  const oid = requireObjectId(id, "business");
  const data = patchSchema.parse(await req.json());
  const { BusinessProfile } = await getDb();
  const b = await BusinessProfile.findById(oid);
  if (!b) throw new ApiError(404, "Business not found.");

  const isOwner = String(b.ownerId) === user.id;
  const isManager = can(user.role, "yayaLifeDirectory");
  if (!isOwner && !isManager) throw new ApiError(403, "You do not have permission to edit this business.");

  if (data.name !== undefined) b.name = data.name;
  if (data.description !== undefined) b.description = data.description;
  if (data.location !== undefined) b.location = data.location;
  if (data.services !== undefined) b.services = cleanTags(data.services, 20, 100);
  if (data.websiteUrl !== undefined) b.websiteUrl = safeUrl(data.websiteUrl);
  if (data.publicContact !== undefined) b.publicContact = data.publicContact;
  if (data.operatingStatus !== undefined) b.operatingStatus = data.operatingStatus;

  if (data.status !== undefined || data.verificationTier !== undefined) {
    if (!isManager) throw new ApiError(403, "Only directory administrators can change publication or verification status.");
    if (data.status !== undefined) b.status = data.status;
    if (data.verificationTier !== undefined) {
      b.verificationTier = data.verificationTier;
      b.verifiedBy = data.verificationTier === "member_submitted" ? undefined : user.id;
      b.verifiedAt = data.verificationTier === "member_submitted" ? undefined : new Date();
    }
  }
  await b.save();
  await audit(user, "yaya_life.business_update", b.name, { entity: "business_profile", entityId: oid, after: data }, req);
  return { ok: true };
});
