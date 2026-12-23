import { z } from "zod";
import { audit, handle } from "@/lib/api";
import { ApiError } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { notifyUsers } from "@/lib/notify";
import { can } from "@/lib/rbac";
import { requireObjectId, requireYayaLifeApi } from "@/lib/yaya-life-server";

export const dynamic = "force-dynamic";

const patchSchema = z
  .object({
    status: z.enum(["draft", "published", "paused", "archived"]),
  })
  .strict();

export const PATCH = handle(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireYayaLifeApi("yayaLifeProfile", "services");
  const { id } = await ctx.params;
  const oid = requireObjectId(id, "service");
  const { status } = patchSchema.parse(await req.json());
  const { ServiceListing } = await getDb();
  const s = await ServiceListing.findById(oid);
  if (!s) throw new ApiError(404, "Service not found.");
  if (String(s.providerId) !== user.id && !can(user.role, "yayaLifeDirectory")) {
    throw new ApiError(403, "You do not have permission to update this service.");
  }
  s.status = status;
  await s.save();
  await audit(user, "yaya_life.service_status", s.title, { entity: "service_listing", entityId: oid, after: { status } }, req);
  return { ok: true };
});

const enquirySchema = z
  .object({
    message: z.string().trim().min(10).max(1500),
    budgetNote: z.string().trim().max(200).optional().default(""),
  })
  .strict();

export const POST = handle(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireYayaLifeApi("yayaLifeProfile", "services");
  const { id } = await ctx.params;
  const oid = requireObjectId(id, "service");
  const data = enquirySchema.parse(await req.json());
  const db = await getDb();
  const s = await db.ServiceListing.findOne({ _id: oid, status: "published" }).lean<any>();
  if (!s) throw new ApiError(404, "Service not found.");
  if (String(s.providerId) === user.id) throw new ApiError(400, "You cannot send an enquiry to your own service listing.");

  const enq = await db.ServiceEnquiry.create({
    serviceId: oid,
    providerId: s.providerId,
    requesterId: user.id,
    message: data.message,
    budgetNote: data.budgetNote,
    status: "new",
  });
  await notifyUsers([String(s.providerId)], {
    title: `New service enquiry: ${s.title}`,
    body: `${user.name} sent an enquiry about your service.`,
    link: "/yaya-life/services",
    event: "general",
  });
  await audit(user, "yaya_life.service_enquiry", s.title, { entity: "service_enquiry", entityId: String(enq._id) }, req);
  return { ok: true, id: String(enq._id) };
});
