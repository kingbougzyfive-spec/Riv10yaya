import { z } from "zod";
import { audit, handle } from "@/lib/api";
import { ApiError, getUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { notifyUsers } from "@/lib/notify";
import { can } from "@/lib/rbac";
import { cleanTags } from "@/lib/yaya-life";
import { assertYayaLifeModule, isUserMinor, requireObjectId, requireYayaLifeApi, userNamesMap } from "@/lib/yaya-life-server";

export const dynamic = "force-dynamic";

export const GET = handle(async () => {
  assertYayaLifeModule("mentorship");
  const user = await getUser();
  const isCoordinator = !!user && can(user.role, "yayaLifeMentorship");
  const db = await getDb();

  const mentorFilter = isCoordinator ? {} : { status: "approved" };
  const [mentors, myMentor, sentRequests, incomingRequests, safeguardingQueue] = await Promise.all([
    db.MentorProfile.find(mentorFilter).sort({ createdAt: -1 }).lean<any[]>(),
    user ? db.MentorProfile.findOne({ userId: user.id }).lean<any>() : Promise.resolve(null),
    user ? db.MentorshipRequest.find({ menteeUserId: user.id }).sort({ createdAt: -1 }).lean<any[]>() : Promise.resolve([]),
    user ? db.MentorshipRequest.find({ mentorUserId: user.id, status: { $ne: "safeguarding_review" } }).sort({ createdAt: -1 }).lean<any[]>() : Promise.resolve([]),
    isCoordinator ? db.MentorshipRequest.find({ status: "safeguarding_review" }).sort({ createdAt: -1 }).lean<any[]>() : Promise.resolve([]),
  ]);

  const names = await userNamesMap([
    ...mentors.map((m) => m.userId),
    ...sentRequests.map((r) => r.mentorUserId),
    ...incomingRequests.map((r) => r.menteeUserId),
    ...safeguardingQueue.flatMap((r) => [r.mentorUserId, r.menteeUserId]),
  ]);

  return {
    mentors: mentors.map((m) => ({
      id: String(m._id),
      userId: String(m.userId),
      name: names.get(String(m.userId)) || "Mentor",
      headline: m.headline,
      background: m.background,
      expertise: m.expertise || [],
      industries: m.industries || [],
      mentorshipAreas: m.mentorshipAreas || [],
      format: m.format,
      availability: m.availability || "",
      capacity: m.capacity || 3,
      status: m.status,
    })),
    myMentor: myMentor
      ? {
          id: String(myMentor._id),
          headline: myMentor.headline,
          status: myMentor.status,
          capacity: myMentor.capacity,
          availability: myMentor.availability,
        }
      : null,
    sentRequests: sentRequests.map((r) => ({
      id: String(r._id),
      mentorName: names.get(String(r.mentorUserId)) || "Mentor",
      goals: r.goals,
      areas: r.areas || [],
      status: r.status,
      requiresSafeguardingReview: !!r.requiresSafeguardingReview,
      mentorNote: r.mentorNote || "",
      createdAt: r.createdAt,
    })),
    incomingRequests: incomingRequests.map((r) => ({
      id: String(r._id),
      menteeName: names.get(String(r.menteeUserId)) || "Member",
      goals: r.goals,
      areas: r.areas || [],
      status: r.status,
      requiresSafeguardingReview: !!r.requiresSafeguardingReview,
      createdAt: r.createdAt,
    })),
    safeguardingQueue: safeguardingQueue.map((r) => ({
      id: String(r._id),
      mentorName: names.get(String(r.mentorUserId)) || "Mentor",
      menteeName: names.get(String(r.menteeUserId)) || "Minor member",
      goals: r.goals,
      areas: r.areas || [],
      createdAt: r.createdAt,
    })),
    isCoordinator,
  };
});

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("apply_mentor"),
    headline: z.string().trim().min(5).max(140),
    background: z.string().trim().min(20).max(2000),
    expertise: z.array(z.string().trim().min(1).max(80)).max(15).default([]),
    industries: z.array(z.string().trim().min(1).max(80)).max(10).default([]),
    mentorshipAreas: z.array(z.string().trim().min(1).max(80)).max(10).default([]),
    format: z.enum(["virtual", "in_person", "hybrid"]).default("virtual"),
    availability: z.string().trim().max(200).optional().default(""),
    capacity: z.number().int().min(1).max(50).default(3),
  }),
  z.object({
    action: z.literal("request_mentorship"),
    mentorUserId: z.string(),
    goals: z.string().trim().min(10).max(1500),
    areas: z.array(z.string().trim().min(1).max(80)).max(10).default([]),
  }),
  z.object({
    action: z.literal("respond_request"),
    requestId: z.string(),
    decision: z.enum(["accepted", "declined", "completed"]),
    mentorNote: z.string().trim().max(600).optional().default(""),
  }),
  z.object({
    action: z.literal("review_mentor"),
    mentorId: z.string(),
    status: z.enum(["approved", "paused", "suspended"]),
  }),
  z.object({
    action: z.literal("review_safeguarding"),
    requestId: z.string(),
    approve: z.boolean(),
    coordinatorNote: z.string().trim().max(600).optional().default(""),
  }),
]);

export const POST = handle(async (req) => {
  const user = await requireYayaLifeApi("yayaLifeProfile", "mentorship");
  const data = actionSchema.parse(await req.json());
  const db = await getDb();

  if (data.action === "apply_mentor") {
    await db.MentorProfile.findOneAndUpdate(
      { userId: user.id },
      {
        $set: {
          headline: data.headline,
          background: data.background,
          expertise: cleanTags(data.expertise, 15, 80),
          industries: cleanTags(data.industries, 10, 80),
          mentorshipAreas: cleanTags(data.mentorshipAreas, 10, 80),
          format: data.format,
          availability: data.availability,
          capacity: data.capacity,
          status: "pending_review",
        },
        $setOnInsert: { userId: user.id },
      },
      { upsert: true, new: true },
    );
    await audit(user, "yaya_life.mentor_apply", user.id, { entity: "mentor_profile", entityId: user.id }, req);
    return { ok: true, status: "pending_review" };
  }

  if (data.action === "request_mentorship") {
    const mentorUid = requireObjectId(data.mentorUserId, "mentor");
    if (mentorUid === user.id) throw new ApiError(400, "You cannot request mentorship from yourself.");
    const mentor = await db.MentorProfile.findOne({ userId: mentorUid, status: "approved" }).lean<any>();
    if (!mentor) throw new ApiError(404, "Approved mentor not found.");
    const minor = await isUserMinor(user.id);
    const status = minor ? "safeguarding_review" : "pending";
    const doc = await db.MentorshipRequest.create({
      mentorUserId: mentorUid,
      menteeUserId: user.id,
      goals: data.goals,
      areas: cleanTags(data.areas, 10, 80),
      requiresSafeguardingReview: minor,
      status,
    });
    if (!minor) {
      await notifyUsers([mentorUid], {
        title: "New mentorship request",
        body: `${user.name} requested mentorship.`,
        link: "/yaya-life/mentorship",
        event: "general",
      });
    }
    await audit(user, "yaya_life.mentorship_request", mentorUid, { entity: "mentorship_request", entityId: String(doc._id), after: { requiresSafeguardingReview: minor } }, req);
    return { ok: true, status, requiresSafeguardingReview: minor };
  }

  if (data.action === "respond_request") {
    const rid = requireObjectId(data.requestId, "mentorship request");
    const r = await db.MentorshipRequest.findById(rid);
    if (!r) throw new ApiError(404, "Request not found.");
    if (String(r.mentorUserId) !== user.id) throw new ApiError(403, "Only the assigned mentor can respond.");
    if (r.status === "safeguarding_review") throw new ApiError(403, "This request requires safeguarding approval from a coordinator first.");
    r.status = data.decision;
    if (data.mentorNote) r.mentorNote = data.mentorNote;
    await r.save();
    await audit(user, "yaya_life.mentorship_respond", rid, { entity: "mentorship_request", entityId: rid, after: { status: data.decision } }, req);
    return { ok: true };
  }

  if (!can(user.role, "yayaLifeMentorship")) throw new ApiError(403, "Only mentorship coordinators can perform this action.");

  if (data.action === "review_mentor") {
    const mid = requireObjectId(data.mentorId, "mentor profile");
    const m = await db.MentorProfile.findById(mid);
    if (!m) throw new ApiError(404, "Mentor profile not found.");
    m.status = data.status;
    m.approvedBy = data.status === "approved" ? user.id : m.approvedBy;
    m.approvedAt = data.status === "approved" ? new Date() : m.approvedAt;
    await m.save();
    await audit(user, "yaya_life.mentor_review", mid, { entity: "mentor_profile", entityId: mid, after: { status: data.status } }, req);
    return { ok: true };
  }

  const rid = requireObjectId(data.requestId, "mentorship request");
  const r = await db.MentorshipRequest.findById(rid);
  if (!r || r.status !== "safeguarding_review") throw new ApiError(404, "Safeguarding review request not found.");
  r.safeguardingApprovedBy = user.id;
  r.safeguardingApprovedAt = new Date();
  r.coordinatorNote = data.coordinatorNote;
  r.status = data.approve ? "pending" : "declined";
  await r.save();
  if (data.approve) {
    await notifyUsers([String(r.mentorUserId)], {
      title: "Approved mentorship request (supervised)",
      body: "A mentorship coordinator approved a minor's request under safeguarding guidelines.",
      link: "/yaya-life/mentorship",
      event: "general",
    });
  }
  await audit(user, "yaya_life.mentorship_safeguarding", rid, { entity: "mentorship_request", entityId: rid, after: { approve: data.approve } }, req);
  return { ok: true };
});
