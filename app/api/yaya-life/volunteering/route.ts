import { z } from "zod";
import { audit, handle } from "@/lib/api";
import { ApiError, getUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { can } from "@/lib/rbac";
import { VOLUNTEER_CATEGORIES } from "@/lib/yaya-life";
import { assertYayaLifeModule, requireObjectId, requireYayaLifeApi, uniqueSlug } from "@/lib/yaya-life-server";

export const dynamic = "force-dynamic";

export const GET = handle(async () => {
  assertYayaLifeModule("volunteering");
  const user = await getUser();
  const isManager = !!user && can(user.role, "yayaLifeAdmin");
  const db = await getDb();
  const filter = isManager ? {} : { status: { $in: ["open", "active"] } };
  const [rows, myApps] = await Promise.all([
    db.VolunteerInitiative.find(filter).sort({ createdAt: -1 }).limit(60).lean<any[]>(),
    user ? db.VolunteerApplication.find({ userId: user.id }).lean<any[]>() : Promise.resolve([]),
  ]);
  const appMap = new Map(myApps.map((a) => [String(a.initiativeId), a.status]));
  return {
    rows: rows.map((v) => ({
      id: String(v._id),
      title: v.title,
      description: v.description,
      category: v.category,
      location: v.location || "",
      requirements: v.requirements || "",
      teamSize: v.teamSize || 0,
      startsAt: v.startsAt,
      endsAt: v.endsAt,
      status: v.status,
      myStatus: appMap.get(String(v._id)) || null,
    })),
    isManager,
  };
});

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("propose"),
    title: z.string().trim().min(3).max(160),
    description: z.string().trim().min(10).max(3000),
    category: z.enum(VOLUNTEER_CATEGORIES),
    location: z.string().trim().max(140).optional().default(""),
    requirements: z.string().trim().max(1000).optional().default(""),
    teamSize: z.number().int().min(0).max(5000).optional().default(0),
    publishNow: z.boolean().optional().default(false),
  }),
  z.object({
    action: z.literal("apply"),
    initiativeId: z.string(),
    motivation: z.string().trim().min(10).max(1200),
    skillsNote: z.string().trim().max(500).optional().default(""),
  }),
  z.object({
    action: z.literal("review"),
    initiativeId: z.string(),
    status: z.enum(["open", "active", "closed", "rejected"]),
  }),
]);

export const POST = handle(async (req) => {
  const user = await requireYayaLifeApi("yayaLifeProfile", "volunteering");
  const data = actionSchema.parse(await req.json());
  const db = await getDb();

  if (data.action === "propose") {
    const isManager = can(user.role, "yayaLifeAdmin");
    const status = isManager && data.publishNow ? "open" : "pending_review";
    const doc = await db.VolunteerInitiative.create({
      title: data.title,
      slug: uniqueSlug(data.title),
      description: data.description,
      category: data.category,
      location: data.location,
      requirements: data.requirements,
      teamSize: data.teamSize,
      submittedBy: user.id,
      status,
      approvedBy: status === "open" ? user.id : undefined,
    });
    await audit(user, "yaya_life.volunteer_propose", doc.title, { entity: "volunteer_initiative", entityId: String(doc._id) }, req);
    return { ok: true, id: String(doc._id), status };
  }

  if (data.action === "apply") {
    const iid = requireObjectId(data.initiativeId, "initiative");
    const init = await db.VolunteerInitiative.findOne({ _id: iid, status: { $in: ["open", "active"] } }).lean<any>();
    if (!init) throw new ApiError(404, "Initiative not found or not open.");
    await db.VolunteerApplication.findOneAndUpdate(
      { userId: user.id, initiativeId: iid },
      { $setOnInsert: { userId: user.id, initiativeId: iid, motivation: data.motivation, skillsNote: data.skillsNote, status: "applied" } },
      { upsert: true },
    );
    await audit(user, "yaya_life.volunteer_apply", init.title, { entity: "volunteer_application", entityId: iid }, req);
    return { ok: true };
  }

  if (!can(user.role, "yayaLifeAdmin")) throw new ApiError(403, "Only administrators can change initiative status.");
  const iid = requireObjectId(data.initiativeId, "initiative");
  const init = await db.VolunteerInitiative.findById(iid);
  if (!init) throw new ApiError(404, "Initiative not found.");
  init.status = data.status;
  if (data.status === "open" && !init.approvedBy) init.approvedBy = user.id;
  await init.save();
  await audit(user, "yaya_life.volunteer_review", init.title, { entity: "volunteer_initiative", entityId: iid, after: { status: data.status } }, req);
  return { ok: true };
});
