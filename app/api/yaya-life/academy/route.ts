import { z } from "zod";
import { audit, handle } from "@/lib/api";
import { getUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { can } from "@/lib/rbac";
import { ACADEMY_CATEGORIES, cleanTags, escapeRegex, parsePagination } from "@/lib/yaya-life";
import { assertYayaLifeModule, requireYayaLifeApi, uniqueSlug } from "@/lib/yaya-life-server";

export const dynamic = "force-dynamic";

export const GET = handle(async (req) => {
  assertYayaLifeModule("academy");
  const url = new URL(req.url);
  const { page, limit, skip } = parsePagination(url.searchParams);
  const q = (url.searchParams.get("q") || "").trim();
  const category = (url.searchParams.get("category") || "").trim();
  const level = (url.searchParams.get("level") || "").trim();
  const statusParam = (url.searchParams.get("status") || "").trim();

  const user = await getUser();
  const isManager = !!user && can(user.role, "yayaLifeAcademy");

  const filter: Record<string, any> = {};
  if (isManager && statusParam && ["draft", "published", "archived", "all"].includes(statusParam)) {
    if (statusParam !== "all") filter.status = statusParam;
  } else {
    filter.status = "published";
  }
  if (category && (ACADEMY_CATEGORIES as readonly string[]).includes(category)) filter.category = category;
  if (level && ["beginner", "intermediate", "advanced"].includes(level)) filter.level = level;
  if (q) {
    const rx = { $regex: escapeRegex(q), $options: "i" };
    filter.$or = [{ title: rx }, { description: rx }, { instructorName: rx }];
  }

  const db = await getDb();
  const [rows, total, enrollments] = await Promise.all([
    db.Course.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean<any[]>(),
    db.Course.countDocuments(filter),
    user ? db.CourseEnrollment.find({ userId: user.id }).lean<any[]>() : Promise.resolve([]),
  ]);
  const enrMap = new Map(enrollments.map((e) => [String(e.courseId), e]));

  return {
    rows: rows.map((c) => {
      const enr = enrMap.get(String(c._id));
      return {
        id: String(c._id),
        slug: c.slug,
        title: c.title,
        description: c.description,
        category: c.category,
        instructorName: c.instructorName,
        objectives: c.objectives || [],
        durationLabel: c.durationLabel || "",
        level: c.level,
        accredited: !!c.accredited,
        certificateAvailable: !!c.certificateAvailable,
        status: c.status,
        enrolled: !!enr,
        progressPercent: enr?.progressPercent ?? 0,
        enrollmentStatus: enr?.status ?? null,
      };
    }),
    total,
    page,
    limit,
  };
});

const createSchema = z
  .object({
    title: z.string().trim().min(3).max(160),
    description: z.string().trim().min(10).max(3000),
    category: z.enum(ACADEMY_CATEGORIES),
    instructorName: z.string().trim().min(2).max(120),
    objectives: z.array(z.string().trim().min(1).max(200)).max(12).default([]),
    durationLabel: z.string().trim().max(80).optional().default(""),
    level: z.enum(["beginner", "intermediate", "advanced"]).default("beginner"),
    certificateAvailable: z.boolean().optional().default(false),
    status: z.enum(["draft", "published"]).default("published"),
  })
  .strict();

export const POST = handle(async (req) => {
  const user = await requireYayaLifeApi("yayaLifeAcademy", "academy");
  const data = createSchema.parse(await req.json());
  const { Course } = await getDb();
  const doc = await Course.create({
    ...data,
    slug: uniqueSlug(data.title),
    objectives: cleanTags(data.objectives, 12, 200),
    accredited: false, // Never claim accreditation automatically
    createdBy: user.id,
  });
  await audit(user, "yaya_life.course_create", doc.title, { entity: "course", entityId: String(doc._id) }, req);
  return { ok: true, id: String(doc._id) };
});
