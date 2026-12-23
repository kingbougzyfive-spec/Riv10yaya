import { handle } from "@/lib/api";
import { getDb } from "@/lib/db";
import { can } from "@/lib/rbac";
import { requireYayaLifeApi } from "@/lib/yaya-life-server";

export const dynamic = "force-dynamic";

export const GET = handle(async () => {
  const user = await requireYayaLifeApi("yayaLifeAdmin");
  const db = await getDb();

  const [
    profilesPublished,
    oppsPending,
    oppsPublished,
    bizPending,
    bizPublished,
    servicesPublished,
    coursesPublished,
    mentorsPending,
    safeguardingPending,
    reportsOpen,
    volunteerPending,
    enterprisePending,
  ] = await Promise.all([
    db.YayaLifeProfile.countDocuments({ status: "published" }),
    db.Opportunity.countDocuments({ status: "pending_review" }),
    db.Opportunity.countDocuments({ status: "published" }),
    db.BusinessProfile.countDocuments({ status: "pending_review" }),
    db.BusinessProfile.countDocuments({ status: "published" }),
    db.ServiceListing.countDocuments({ status: "published" }),
    db.Course.countDocuments({ status: "published" }),
    db.MentorProfile.countDocuments({ status: "pending_review" }),
    db.MentorshipRequest.countDocuments({ status: "safeguarding_review" }),
    db.CommunityReport.countDocuments({ status: { $in: ["open", "reviewing"] } }),
    db.VolunteerInitiative.countDocuments({ status: "pending_review" }),
    db.ProjectRequest.countDocuments({ status: "submitted" }),
  ]);

  return {
    permissions: {
      opportunities: can(user.role, "yayaLifeOpportunities"),
      directory: can(user.role, "yayaLifeDirectory"),
      academy: can(user.role, "yayaLifeAcademy"),
      mentorship: can(user.role, "yayaLifeMentorship"),
      moderate: can(user.role, "yayaLifeModerate"),
      moderateAct: can(user.role, "yayaLifeModerateAct"),
      enterprise: can(user.role, "yayaLifeEnterprise"),
    },
    stats: {
      profilesPublished,
      oppsPending,
      oppsPublished,
      bizPending,
      bizPublished,
      servicesPublished,
      coursesPublished,
      mentorsPending,
      safeguardingPending,
      reportsOpen,
      volunteerPending,
      enterprisePending,
    },
  };
});
