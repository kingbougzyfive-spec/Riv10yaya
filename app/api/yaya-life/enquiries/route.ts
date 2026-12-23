import { z } from "zod";
import { audit, handle } from "@/lib/api";
import { ApiError } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { requireObjectId, requireYayaLifeApi, userNamesMap } from "@/lib/yaya-life-server";

export const dynamic = "force-dynamic";

export const GET = handle(async () => {
  const user = await requireYayaLifeApi("yayaLifeProfile", "services");
  const db = await getDb();
  const [incoming, sent] = await Promise.all([
    db.ServiceEnquiry.find({ providerId: user.id }).sort({ createdAt: -1 }).limit(50).lean<any[]>(),
    db.ServiceEnquiry.find({ requesterId: user.id }).sort({ createdAt: -1 }).limit(50).lean<any[]>(),
  ]);
  const allSvcIds = [...new Set([...incoming, ...sent].map((e) => String(e.serviceId)))];
  const svcs = allSvcIds.length ? await db.ServiceListing.find({ _id: { $in: allSvcIds } }, { title: 1 }).lean<any[]>() : [];
  const svcMap = new Map(svcs.map((s) => [String(s._id), s.title]));
  const names = await userNamesMap([...incoming.map((e) => e.requesterId), ...sent.map((e) => e.providerId)]);

  return {
    incoming: incoming.map((e) => ({
      id: String(e._id),
      serviceTitle: svcMap.get(String(e.serviceId)) || "Service",
      otherName: names.get(String(e.requesterId)) || "Member",
      message: e.message,
      budgetNote: e.budgetNote,
      status: e.status,
      providerReply: e.providerReply || "",
      createdAt: e.createdAt,
    })),
    sent: sent.map((e) => ({
      id: String(e._id),
      serviceTitle: svcMap.get(String(e.serviceId)) || "Service",
      otherName: names.get(String(e.providerId)) || "Provider",
      message: e.message,
      budgetNote: e.budgetNote,
      status: e.status,
      providerReply: e.providerReply || "",
      createdAt: e.createdAt,
    })),
  };
});

const patchSchema = z
  .object({
    id: z.string(),
    status: z.enum(["replied", "accepted", "closed"]),
    providerReply: z.string().trim().max(1500).optional().default(""),
  })
  .strict();

export const PATCH = handle(async (req) => {
  const user = await requireYayaLifeApi("yayaLifeProfile", "services");
  const data = patchSchema.parse(await req.json());
  const oid = requireObjectId(data.id, "enquiry");
  const { ServiceEnquiry } = await getDb();
  const enq = await ServiceEnquiry.findById(oid);
  if (!enq) throw new ApiError(404, "Enquiry not found.");
  if (String(enq.providerId) !== user.id) throw new ApiError(403, "Only the service provider can respond to this enquiry.");
  enq.status = data.status;
  if (data.providerReply) enq.providerReply = data.providerReply;
  await enq.save();
  await audit(user, "yaya_life.service_enquiry_reply", oid, { entity: "service_enquiry", entityId: oid, after: { status: data.status } }, req);
  return { ok: true };
});
