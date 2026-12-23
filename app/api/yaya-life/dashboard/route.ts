import { handle } from "@/lib/api";
import { getDb } from "@/lib/db";
import { computeProfileCompletion } from "@/lib/yaya-life";
import { requireYayaLifeApi } from "@/lib/yaya-life-server";

export const dynamic = "force-dynamic";

export const GET = handle(async () => {
  const user = await requireYayaLifeApi("yayaLifeProfile");
  const db = await getDb();
  const [
    profile,
    savedCount,
    applicationCount,
    recentOpps,
    enrollments,
    mentorProfile,
    myRequests,
    myBusinesses,
    receivedEnquiries,
    achievementsCount,
    unreadNotes,
  ] = await Promise.all([
    db.YayaLifeProfile.findOne({ userId: user.id }).lean<any>(),
    db.SavedOpportunity.countDocuments({ userId: user.id }),
    db.OpportunityApplication.countDocuments({ userId: user.id }),
    db.Opportunity.find({ status: "published" }).sort({ publishedAt: -1, createdAt: -1 }).limit(5).lean<any[]>(),
    db.CourseEnrollment.find({ userId: user.id }).sort({ updatedAt: -1 }).limit(5).lean<any[]>(),
    db.MentorProfile.findOne({ userId: user.id }, { status: 1 }).lean<any>(),
    db.MentorshipRequest.countDocuments({ menteeUserId: user.id, status: { $in: ["pending", "safeguarding_review", "accepted"] } }),
    db.BusinessProfile.countDocuments({ ownerId: user.id }),
    db.ServiceEnquiry.countDocuments({ providerId: user.id, status: "new" }),
    db.Achievement.countDocuments({ userId: user.id }),
    db.Notification.countDocuments({ user: user.id, readAt: null }),
  ]);

  const completion = computeProfileCompletion(profile);
  return {
    completion,
    counts: {
      savedOpportunities: savedCount,
      applications: applicationCount,
      enrollments: enrollments.length,
      mentorshipActive: myRequests,
      businesses: myBusinesses,
      newEnquiries: receivedEnquiries,
      achievements: achievementsCount,
      unreadNotifications: unreadNotes,
    },
    mentorStatus: mentorProfile?.status ?? null,
    recentOpportunities: recentOpps.map((o) => ({
      id: String(o._id),
      title: o.title,
      organisation: o.organisation,
      category: o.category,
      location: o.location,
      workMode: o.workMode,
      deadline: o.deadline,
      verified: !!o.verified,
    })),
  };
});
