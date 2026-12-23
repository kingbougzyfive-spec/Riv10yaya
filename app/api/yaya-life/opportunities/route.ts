import { z } from "zod";
import { audit, handle } from "@/lib/api";
import { getUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { can } from "@/lib/rbac";
import { escapeRegex, OPPORTUNITY_CATEGORIES, parsePagination, safeUrl } from "@/lib/yaya-life";
import { assertYayaLifeModule, optionalSafeUrl, requireYayaLifeApi, uniqueSlug } from "@/lib/yaya-life-server";

export const dynamic = "force-dynamic";

export const GET = handle(async (req) => {
  assertYayaLifeModule("opportunities");
  const url = new URL(req.url);
  const { page, limit, skip } = parsePagination(url.searchParams);
  const q = (url.searchParams.get("q") || "").trim();
  const category = (url.searchParams.get("category") || "").trim();
  const workMode = (url.searchParams.get("workMode") || "").trim();
  const location = (url.searchParams.get("location") || "").trim();
  const statusParam = (url.searchParams.get("status") || "").trim();

  const user = await getUser();
  const isManager = !!user && can(user.role, "yayaLifeOpportunities");

  const filter: Record<string, any> = {};
  if (isManager && statusParam && ["draft", "pending_review", "published", "archived", "all"].includes(statusParam)) {
    if (statusParam !== "all") filter.status = statusParam;
  } else {
    filter.status = "published";
  }
  if (category && (OPPORTUNITY_CATEGORIES as readonly string[]).includes(category)) filter.category = category;
  if (workMode && ["remote", "physical", "hybrid"].includes(workMode)) filter.workMode = workMode;
  if (location) filter.location = { $regex: escapeRegex(location), $options: "i" };
  if (q) {
    const rx = { $regex: escapeRegex(q), $options: "i" };
    filter.$or = [{ title: rx }, { organisation: rx }, { description: rx }];
  }

  const db = await getDb();
  const [rows, total, savedIds, appliedIds] = await Promise.all([
    db.Opportunity.find(filter).sort({ publishedAt: -1, createdAt: -1 }).skip(skip).limit(limit).lean<any[]>(),
    db.Opportunity.countDocuments(filter),
    user ? db.SavedOpportunity.find({ userId: user.id }, { opportunityId: 1 }).lean<any[]>() : Promise.resolve([]),
    user ? db.OpportunityApplication.find({ userId: user.id }, { opportunityId: 1, status: 1 }).lean<any[]>() : Promise.resolve([]),
  ]);

  const savedSet = new Set(savedIds.map((s) => String(s.opportunityId)));
  const appMap = new Map(appliedIds.map((a) => [String(a.opportunityId), a.status]));

  return {
    rows: rows.map((o) => ({
      id: String(o._id),
      slug: o.slug,
      title: o.title,
      organisation: o.organisation,
      category: o.category,
      location: o.location,
      workMode: o.workMode,
      deadline: o.deadline,
      verified: !!o.verified,
      status: o.status,
      internalApplyEnabled: !!o.internalApplyEnabled,
      applicationUrl: o.applicationUrl || "",
      description: o.description,
      saved: savedSet.has(String(o._id)),
      applicationStatus: appMap.get(String(o._id)) || null,
      publishedAt: o.publishedAt,
    })),
    total,
    page,
    limit,
  };
});

const createSchema = z
  .object({
    title: z.string().trim().min(3).max(160),
    description: z.string().trim().min(10).max(4000),
    organisation: z.string().trim().min(2).max(140),
    category: z.enum(OPPORTUNITY_CATEGORIES),
    location: z.string().trim().max(140).optional().default(""),
    workMode: z.enum(["remote", "physical", "hybrid"]).default("physical"),
    eligibility: z.string().trim().max(1500).optional().default(""),
    qualifications: z.string().trim().max(1500).optional().default(""),
    deadline: z.string().optional().default(""),
    applicationUrl: optionalSafeUrl,
    internalApplyEnabled: z.boolean().optional().default(false),
    contactEmail: z.string().trim().max(140).optional().default(""),
    publishNow: z.boolean().optional().default(false),
  })
  .strict();

export const POST = handle(async (req) => {
  const user = await requireYayaLifeApi("yayaLifeProfile", "opportunities");
  const data = createSchema.parse(await req.json());
  const isManager = can(user.role, "yayaLifeOpportunities");
  const publish = isManager && data.publishNow;
  const deadline = data.deadline && !Number.isNaN(Date.parse(data.deadline)) ? new Date(data.deadline) : undefined;

  const { Opportunity } = await getDb();
  const doc = await Opportunity.create({
    title: data.title,
    slug: uniqueSlug(data.title),
    description: data.description,
    organisation: data.organisation,
    category: data.category,
    location: data.location,
    workMode: data.workMode,
    eligibility: data.eligibility,
    qualifications: data.qualifications,
    deadline,
    applicationUrl: safeUrl(data.applicationUrl),
    internalApplyEnabled: isManager ? data.internalApplyEnabled : false,
    contactEmail: data.contactEmail,
    status: publish ? "published" : "pending_review",
    verified: false, // Never auto-verified on creation
    submittedBy: user.id,
    publishedAt: publish ? new Date() : undefined,
  });

  await audit(user, "yaya_life.opportunity_create", doc.title, { entity: "opportunity", entityId: String(doc._id) }, req);
  return { ok: true, id: String(doc._id), status: doc.status };
});
