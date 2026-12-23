import { z } from "zod";
import { audit, handle } from "@/lib/api";
import { ApiError } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { ACHIEVEMENT_TYPES, safeUrl } from "@/lib/yaya-life";
import { optionalSafeUrl, requireObjectId, requireYayaLifeApi } from "@/lib/yaya-life-server";

export const dynamic = "force-dynamic";

export const GET = handle(async () => {
  const user = await requireYayaLifeApi("yayaLifeProfile", "passport");
  const db = await getDb();
  const [rows, enrollments] = await Promise.all([
    db.Achievement.find({ userId: user.id }).sort({ achievedAt: -1 }).lean<any[]>(),
    db.CourseEnrollment.find({ userId: user.id, status: "completed" }).countDocuments(),
  ]);
  return {
    rows: rows.map((a) => ({
      id: String(a._id),
      type: a.type,
      title: a.title,
      issuer: a.issuer || "",
      description: a.description || "",
      evidenceUrl: a.evidenceUrl || "",
      achievedAt: a.achievedAt,
      visibility: a.visibility,
      verified: !!a.verified,
    })),
    summary: {
      total: rows.length,
      verified: rows.filter((a) => a.verified).length,
      coursesCompleted: enrollments,
    },
  };
});

const createSchema = z
  .object({
    type: z.enum(ACHIEVEMENT_TYPES),
    title: z.string().trim().min(2).max(160),
    issuer: z.string().trim().max(140).optional().default(""),
    description: z.string().trim().max(1000).optional().default(""),
    evidenceUrl: optionalSafeUrl,
    achievedAt: z.string().optional().default(""),
    visibility: z.enum(["private", "community", "public"]).default("private"),
  })
  .strict();

export const POST = handle(async (req) => {
  const user = await requireYayaLifeApi("yayaLifeProfile", "passport");
  const data = createSchema.parse(await req.json());
  const date = data.achievedAt && !Number.isNaN(Date.parse(data.achievedAt)) ? new Date(data.achievedAt) : new Date();
  const { Achievement } = await getDb();
  const doc = await Achievement.create({
    userId: user.id,
    type: data.type,
    title: data.title,
    issuer: data.issuer,
    description: data.description,
    evidenceUrl: safeUrl(data.evidenceUrl),
    achievedAt: date,
    visibility: data.visibility,
    verified: false,
  });
  await audit(user, "yaya_life.achievement_add", doc.title, { entity: "achievement", entityId: String(doc._id) }, req);
  return { ok: true, id: String(doc._id) };
});

const patchSchema = z
  .object({
    id: z.string(),
    visibility: z.enum(["private", "community", "public"]),
  })
  .strict();

export const PATCH = handle(async (req) => {
  const user = await requireYayaLifeApi("yayaLifeProfile", "passport");
  const data = patchSchema.parse(await req.json());
  const oid = requireObjectId(data.id, "achievement");
  const { Achievement } = await getDb();
  const a = await Achievement.findOne({ _id: oid, userId: user.id });
  if (!a) throw new ApiError(404, "Achievement not found.");
  a.visibility = data.visibility;
  await a.save();
  return { ok: true };
});

export const DELETE = handle(async (req) => {
  const user = await requireYayaLifeApi("yayaLifeProfile", "passport");
  const id = new URL(req.url).searchParams.get("id");
  const oid = requireObjectId(id, "achievement");
  const { Achievement } = await getDb();
  const res = await Achievement.deleteOne({ _id: oid, userId: user.id });
  if (!res.deletedCount) throw new ApiError(404, "Achievement not found.");
  return { ok: true };
});
