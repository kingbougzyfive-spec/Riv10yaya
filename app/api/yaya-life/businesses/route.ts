import { z } from "zod";
import { audit, handle } from "@/lib/api";
import { getUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { can } from "@/lib/rbac";
import { BUSINESS_CATEGORIES, cleanTags, escapeRegex, parsePagination, safeUrl } from "@/lib/yaya-life";
import { assertYayaLifeModule, optionalSafeUrl, requireYayaLifeApi, uniqueSlug } from "@/lib/yaya-life-server";

export const dynamic = "force-dynamic";

export const GET = handle(async (req) => {
  assertYayaLifeModule("businesses");
  const url = new URL(req.url);
  const { page, limit, skip } = parsePagination(url.searchParams);
  const q = (url.searchParams.get("q") || "").trim();
  const category = (url.searchParams.get("category") || "").trim();
  const location = (url.searchParams.get("location") || "").trim();
  const tier = (url.searchParams.get("tier") || "").trim();
  const mine = url.searchParams.get("mine") === "1";
  const statusParam = (url.searchParams.get("status") || "").trim();

  const user = await getUser();
  const isManager = !!user && can(user.role, "yayaLifeDirectory");

  const filter: Record<string, any> = {};
  if (mine && user) {
    filter.ownerId = user.id;
  } else if (isManager && statusParam && ["draft", "pending_review", "published", "archived", "all"].includes(statusParam)) {
    if (statusParam !== "all") filter.status = statusParam;
  } else {
    filter.status = "published";
  }
  if (category && (BUSINESS_CATEGORIES as readonly string[]).includes(category)) filter.category = category;
  if (location) filter.location = { $regex: escapeRegex(location), $options: "i" };
  if (tier && ["member_submitted", "reviewed", "verified", "official_partner"].includes(tier)) filter.verificationTier = tier;
  if (q) {
    const rx = { $regex: escapeRegex(q), $options: "i" };
    filter.$or = [{ name: rx }, { description: rx }, { services: rx }, { location: rx }];
  }

  const { BusinessProfile } = await getDb();
  const [rows, total] = await Promise.all([
    BusinessProfile.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean<any[]>(),
    BusinessProfile.countDocuments(filter),
  ]);

  return {
    rows: rows.map((b) => ({
      id: String(b._id),
      slug: b.slug,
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
      isOwner: !!user && String(b.ownerId) === user.id,
    })),
    total,
    page,
    limit,
  };
});

const createSchema = z
  .object({
    name: z.string().trim().min(2).max(140),
    description: z.string().trim().min(10).max(2500),
    category: z.enum(BUSINESS_CATEGORIES),
    location: z.string().trim().max(140).optional().default(""),
    services: z.array(z.string().trim().min(1).max(100)).max(20).default([]),
    websiteUrl: optionalSafeUrl,
    socialLinks: z
      .object({
        instagram: optionalSafeUrl,
        linkedin: optionalSafeUrl,
        x: optionalSafeUrl,
      })
      .optional()
      .default({ instagram: "", linkedin: "", x: "" }),
    publicContact: z.string().trim().max(200).optional().default(""),
    registrationInfo: z.string().trim().max(120).optional().default(""),
  })
  .strict();

export const POST = handle(async (req) => {
  const user = await requireYayaLifeApi("yayaLifeProfile", "businesses");
  const data = createSchema.parse(await req.json());
  const { BusinessProfile } = await getDb();
  const doc = await BusinessProfile.create({
    ownerId: user.id,
    name: data.name,
    slug: uniqueSlug(data.name),
    description: data.description,
    category: data.category,
    location: data.location,
    services: cleanTags(data.services, 20, 100),
    websiteUrl: safeUrl(data.websiteUrl),
    socialLinks: {
      instagram: safeUrl(data.socialLinks?.instagram),
      linkedin: safeUrl(data.socialLinks?.linkedin),
      x: safeUrl(data.socialLinks?.x),
    },
    publicContact: data.publicContact,
    registrationInfo: data.registrationInfo,
    operatingStatus: "active",
    status: "pending_review",
    verificationTier: "member_submitted", // Never auto-endorsed
  });
  await audit(user, "yaya_life.business_create", doc.name, { entity: "business_profile", entityId: String(doc._id) }, req);
  return { ok: true, id: String(doc._id), status: doc.status };
});
