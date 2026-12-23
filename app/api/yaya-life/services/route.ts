import { z } from "zod";
import { audit, handle } from "@/lib/api";
import { getUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { toKobo } from "@/lib/money";
import { escapeRegex, parsePagination, safeUrl, SERVICE_CATEGORIES } from "@/lib/yaya-life";
import { assertYayaLifeModule, optionalSafeUrl, requireYayaLifeApi, uniqueSlug, userNamesMap } from "@/lib/yaya-life-server";

export const dynamic = "force-dynamic";

export const GET = handle(async (req) => {
  assertYayaLifeModule("services");
  const url = new URL(req.url);
  const { page, limit, skip } = parsePagination(url.searchParams);
  const q = (url.searchParams.get("q") || "").trim();
  const category = (url.searchParams.get("category") || "").trim();
  const remoteOnly = url.searchParams.get("remote") === "1";
  const mine = url.searchParams.get("mine") === "1";

  const user = await getUser();
  const filter: Record<string, any> = mine && user ? { providerId: user.id } : { status: "published" };
  if (category && (SERVICE_CATEGORIES as readonly string[]).includes(category)) filter.category = category;
  if (remoteOnly) filter.remoteAvailable = true;
  if (q) {
    const rx = { $regex: escapeRegex(q), $options: "i" };
    filter.$or = [{ title: rx }, { description: rx }, { location: rx }];
  }

  const { ServiceListing } = await getDb();
  const [rows, total] = await Promise.all([
    ServiceListing.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean<any[]>(),
    ServiceListing.countDocuments(filter),
  ]);
  const names = await userNamesMap(rows.map((r) => r.providerId));

  return {
    rows: rows.map((s) => ({
      id: String(s._id),
      slug: s.slug,
      title: s.title,
      description: s.description,
      providerName: names.get(String(s.providerId)) || "YAYA Member",
      isOwner: !!user && String(s.providerId) === user.id,
      category: s.category,
      location: s.location,
      remoteAvailable: !!s.remoteAvailable,
      pricingMode: s.pricingMode,
      priceKobo: s.priceKobo || 0,
      currency: s.currency || "NGN",
      deliveryExpectations: s.deliveryExpectations || "",
      portfolioUrl: s.portfolioUrl || "",
      status: s.status,
    })),
    total,
    page,
    limit,
  };
});

const createSchema = z
  .object({
    title: z.string().trim().min(3).max(140),
    description: z.string().trim().min(10).max(2500),
    category: z.enum(SERVICE_CATEGORIES),
    location: z.string().trim().max(140).optional().default(""),
    remoteAvailable: z.boolean().default(true),
    pricingMode: z.enum(["fixed", "starting_at", "quote"]).default("quote"),
    priceNaira: z.number().min(0).max(100_000_000).optional().default(0),
    deliveryExpectations: z.string().trim().max(500).optional().default(""),
    portfolioUrl: optionalSafeUrl,
  })
  .strict();

export const POST = handle(async (req) => {
  const user = await requireYayaLifeApi("yayaLifeProfile", "services");
  const data = createSchema.parse(await req.json());
  const { ServiceListing } = await getDb();
  const doc = await ServiceListing.create({
    providerId: user.id,
    title: data.title,
    slug: uniqueSlug(data.title),
    description: data.description,
    category: data.category,
    location: data.location,
    remoteAvailable: data.remoteAvailable,
    pricingMode: data.pricingMode,
    priceKobo: data.pricingMode === "quote" ? 0 : toKobo(data.priceNaira),
    currency: "NGN",
    deliveryExpectations: data.deliveryExpectations,
    portfolioUrl: safeUrl(data.portfolioUrl),
    status: "published",
  });
  await audit(user, "yaya_life.service_create", doc.title, { entity: "service_listing", entityId: String(doc._id) }, req);
  return { ok: true, id: String(doc._id) };
});
