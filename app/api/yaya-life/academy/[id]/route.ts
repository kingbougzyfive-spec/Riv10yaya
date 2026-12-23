import crypto from "node:crypto";
import { z } from "zod";
import { audit, handle } from "@/lib/api";
import { ApiError, getUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { can } from "@/lib/rbac";
import { safeUrl } from "@/lib/yaya-life";
import { assertYayaLifeModule, optionalSafeUrl, requireObjectId, requireYayaLifeApi } from "@/lib/yaya-life-server";

export const dynamic = "force-dynamic";

export const GET = handle(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  assertYayaLifeModule("academy");
  const { id } = await ctx.params;
  const oid = requireObjectId(id, "course");
  const db = await getDb();
  const c = await db.Course.findById(oid).lean<any>();
  if (!c) throw new ApiError(404, "Course not found.");
  const user = await getUser();
  const isManager = !!user && can(user.role, "yayaLifeAcademy");
  if (c.status !== "published" && !isManager) throw new ApiError(404, "Course not found.");

  const [lessons, enrollment] = await Promise.all([
    db.CourseLesson.find({ courseId: oid }).sort({ order: 1 }).lean<any[]>(),
    user ? db.CourseEnrollment.findOne({ userId: user.id, courseId: oid }).lean<any>() : Promise.resolve(null),
  ]);
  const completedSet = new Set((enrollment?.completedLessonIds || []).map(String));

  return {
    course: {
      id: String(c._id),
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
      canManage: isManager,
    },
    lessons: lessons.map((l) => ({
      id: String(l._id),
      order: l.order,
      title: l.title,
      content: enrollment || isManager ? l.content : "",
      videoUrl: enrollment || isManager ? l.videoUrl || "" : "",
      resourceUrl: enrollment || isManager ? l.resourceUrl || "" : "",
      durationMinutes: l.durationMinutes || 0,
      completed: completedSet.has(String(l._id)),
    })),
    enrollment: enrollment
      ? {
          id: String(enrollment._id),
          progressPercent: enrollment.progressPercent || 0,
          status: enrollment.status,
          completedAt: enrollment.completedAt,
          certificateCode: enrollment.certificateCode || null,
        }
      : null,
  };
});

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("enroll") }),
  z.object({ action: z.literal("toggle_lesson"), lessonId: z.string() }),
  z.object({
    action: z.literal("add_lesson"),
    title: z.string().trim().min(2).max(160),
    content: z.string().trim().max(8000).optional().default(""),
    videoUrl: optionalSafeUrl,
    resourceUrl: optionalSafeUrl,
    durationMinutes: z.number().int().min(0).max(600).optional().default(0),
  }),
]);

export const POST = handle(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireYayaLifeApi("yayaLifeProfile", "academy");
  const { id } = await ctx.params;
  const oid = requireObjectId(id, "course");
  const data = actionSchema.parse(await req.json());
  const db = await getDb();
  const c = await db.Course.findById(oid).lean<any>();
  if (!c) throw new ApiError(404, "Course not found.");

  if (data.action === "add_lesson") {
    if (!can(user.role, "yayaLifeAcademy")) throw new ApiError(403, "Only Academy administrators can add lessons.");
    const last = await db.CourseLesson.findOne({ courseId: oid }).sort({ order: -1 }).lean<any>();
    const order = (last?.order ?? 0) + 1;
    const lesson = await db.CourseLesson.create({
      courseId: oid,
      order,
      title: data.title,
      content: data.content,
      videoUrl: safeUrl(data.videoUrl),
      resourceUrl: safeUrl(data.resourceUrl),
      durationMinutes: data.durationMinutes,
    });
    await audit(user, "yaya_life.lesson_add", data.title, { entity: "course_lesson", entityId: String(lesson._id) }, req);
    return { ok: true, id: String(lesson._id) };
  }

  if (c.status !== "published") throw new ApiError(400, "This course is not open for enrolment.");
  if (data.action === "enroll") {
    await db.CourseEnrollment.findOneAndUpdate(
      { userId: user.id, courseId: oid },
      { $setOnInsert: { userId: user.id, courseId: oid, completedLessonIds: [], progressPercent: 0, status: "enrolled" } },
      { upsert: true, new: true },
    );
    return { ok: true };
  }

  const lessonId = requireObjectId(data.lessonId, "lesson");
  const lesson = await db.CourseLesson.findOne({ _id: lessonId, courseId: oid }).lean<any>();
  if (!lesson) throw new ApiError(404, "Lesson not found.");
  const enr = await db.CourseEnrollment.findOne({ userId: user.id, courseId: oid });
  if (!enr) throw new ApiError(400, "Please enrol in this course first.");

  const set = new Set((enr.completedLessonIds || []).map(String));
  if (set.has(lessonId)) set.delete(lessonId);
  else set.add(lessonId);
  const totalLessons = await db.CourseLesson.countDocuments({ courseId: oid });
  const percent = totalLessons > 0 ? Math.round((set.size / totalLessons) * 100) : 0;
  enr.completedLessonIds = [...set];
  enr.progressPercent = percent;
  if (percent === 100 && totalLessons > 0) {
    enr.status = "completed";
    enr.completedAt = enr.completedAt || new Date();
    if (c.certificateAvailable && !enr.certificateCode) {
      enr.certificateCode = `YL-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    }
    // Automatically add a course completion record to Development Passport (idempotent via sourceRef)
    await db.Achievement.findOneAndUpdate(
      { userId: user.id, sourceRef: `course:${oid}` },
      {
        $setOnInsert: {
          userId: user.id,
          type: "course_completed",
          title: c.title,
          issuer: "YAYA Life Skills Academy",
          description: `Completed ${totalLessons} lessons in ${c.category}.`,
          achievedAt: new Date(),
          visibility: "private",
          verified: true,
          sourceRef: `course:${oid}`,
        },
      },
      { upsert: true },
    );
  } else {
    enr.status = "enrolled";
  }
  await enr.save();
  return { ok: true, progressPercent: enr.progressPercent, status: enr.status, certificateCode: enr.certificateCode || null };
});
