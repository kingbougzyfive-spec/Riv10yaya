import { Schema } from "mongoose";
import {
  ACADEMY_CATEGORIES,
  ACHIEVEMENT_TYPES,
  BUSINESS_CATEGORIES,
  ENTERPRISE_CATEGORIES,
  OPPORTUNITY_CATEGORIES,
  REPORT_REASONS,
  SERVICE_CATEGORIES,
  VOLUNTEER_CATEGORIES,
} from "./yaya-life";

const opts = { timestamps: true } as const;

/* ---------------- PHASE 1: FOUNDATION ---------------- */

/** Professional profile data for YAYA Life. Identity remains owned by the existing User record. */
export const yayaLifeProfileSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    memberId: { type: Schema.Types.ObjectId, ref: "Member", index: true, sparse: true },
    headline: { type: String, trim: true, maxlength: 120, default: "" },
    bio: { type: String, trim: true, maxlength: 1200, default: "" },
    location: { type: String, trim: true, maxlength: 120, default: "" },
    industry: { type: String, trim: true, maxlength: 80, default: "" },
    yearsExperience: { type: Number, min: 0, max: 70, default: 0 },
    employmentStatus: {
      type: String,
      enum: ["", "student", "employed", "self_employed", "seeking", "intern", "freelancer"],
      default: "",
    },
    workArrangement: {
      type: String,
      enum: ["", "remote", "hybrid", "onsite", "flexible"],
      default: "",
    },
    portfolioUrl: { type: String, trim: true, maxlength: 500, default: "" },
    websiteUrl: { type: String, trim: true, maxlength: 500, default: "" },
    linkedinUrl: { type: String, trim: true, maxlength: 500, default: "" },
    githubUrl: { type: String, trim: true, maxlength: 500, default: "" },
    certifications: { type: [{ type: String, trim: true, maxlength: 120 }], default: [] },
    projects: {
      type: [
        {
          title: { type: String, trim: true, maxlength: 100, required: true },
          description: { type: String, trim: true, maxlength: 400, default: "" },
          url: { type: String, trim: true, maxlength: 500, default: "" },
        },
      ],
      default: [],
    },
    achievementsSummary: { type: String, trim: true, maxlength: 800, default: "" },
    availableForCollab: { type: Boolean, default: false },
    availableForOpportunities: { type: Boolean, default: false },
    skills: { type: [{ type: String, trim: true, maxlength: 60 }], default: [] },
    interests: { type: [{ type: String, trim: true, maxlength: 60 }], default: [] },
    visibility: { type: String, enum: ["private", "community", "public"], default: "private", index: true },
    status: { type: String, enum: ["draft", "published"], default: "draft", index: true },
  },
  opts,
);
yayaLifeProfileSchema.index({ status: 1, visibility: 1, industry: 1 });
yayaLifeProfileSchema.index({ skills: 1 });

/* ---------------- PHASE 2: OPPORTUNITIES, BUSINESS, SERVICES ---------------- */

export const opportunitySchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    slug: { type: String, required: true, unique: true, index: true },
    description: { type: String, required: true, trim: true, maxlength: 4000 },
    organisation: { type: String, required: true, trim: true, maxlength: 140 },
    category: { type: String, enum: OPPORTUNITY_CATEGORIES, required: true, index: true },
    location: { type: String, trim: true, maxlength: 140, default: "" },
    workMode: { type: String, enum: ["remote", "physical", "hybrid"], default: "physical", index: true },
    eligibility: { type: String, trim: true, maxlength: 1500, default: "" },
    qualifications: { type: String, trim: true, maxlength: 1500, default: "" },
    deadline: { type: Date, index: true },
    applicationUrl: { type: String, trim: true, maxlength: 500, default: "" },
    internalApplyEnabled: { type: Boolean, default: false },
    contactEmail: { type: String, trim: true, maxlength: 140, default: "" },
    status: { type: String, enum: ["draft", "pending_review", "published", "archived"], default: "pending_review", index: true },
    verified: { type: Boolean, default: false },
    verifiedBy: { type: Schema.Types.ObjectId, ref: "User" },
    verifiedAt: Date,
    submittedBy: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    publishedAt: Date,
  },
  opts,
);
opportunitySchema.index({ status: 1, category: 1, deadline: 1 });

export const savedOpportunitySchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    opportunityId: { type: Schema.Types.ObjectId, ref: "Opportunity", required: true, index: true },
  },
  opts,
);
savedOpportunitySchema.index({ userId: 1, opportunityId: 1 }, { unique: true });

export const opportunityApplicationSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    opportunityId: { type: Schema.Types.ObjectId, ref: "Opportunity", required: true, index: true },
    coverNote: { type: String, trim: true, maxlength: 2000, default: "" },
    portfolioUrl: { type: String, trim: true, maxlength: 500, default: "" },
    status: {
      type: String,
      enum: ["submitted", "reviewing", "shortlisted", "accepted", "rejected", "withdrawn"],
      default: "submitted",
      index: true,
    },
    reviewerNote: { type: String, trim: true, maxlength: 600, default: "" },
  },
  opts,
);
opportunityApplicationSchema.index({ userId: 1, opportunityId: 1 }, { unique: true });

export const businessProfileSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    slug: { type: String, required: true, unique: true, index: true },
    description: { type: String, required: true, trim: true, maxlength: 2500 },
    category: { type: String, enum: BUSINESS_CATEGORIES, required: true, index: true },
    location: { type: String, trim: true, maxlength: 140, default: "" },
    services: { type: [{ type: String, trim: true, maxlength: 100 }], default: [] },
    websiteUrl: { type: String, trim: true, maxlength: 500, default: "" },
    socialLinks: {
      instagram: { type: String, trim: true, maxlength: 500, default: "" },
      linkedin: { type: String, trim: true, maxlength: 500, default: "" },
      x: { type: String, trim: true, maxlength: 500, default: "" },
    },
    publicContact: { type: String, trim: true, maxlength: 200, default: "" },
    registrationInfo: { type: String, trim: true, maxlength: 120, default: "" },
    operatingStatus: { type: String, enum: ["active", "paused", "closed"], default: "active" },
    status: { type: String, enum: ["draft", "pending_review", "published", "archived"], default: "pending_review", index: true },
    /** Explicitly distinguishes unverified member submissions from reviewed/verified/official partnerships. */
    verificationTier: {
      type: String,
      enum: ["member_submitted", "reviewed", "verified", "official_partner"],
      default: "member_submitted",
      index: true,
    },
    verifiedBy: { type: Schema.Types.ObjectId, ref: "User" },
    verifiedAt: Date,
  },
  opts,
);
businessProfileSchema.index({ status: 1, category: 1, verificationTier: 1 });

export const serviceListingSchema = new Schema(
  {
    providerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    businessId: { type: Schema.Types.ObjectId, ref: "BusinessProfile", index: true, sparse: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    slug: { type: String, required: true, unique: true, index: true },
    description: { type: String, required: true, trim: true, maxlength: 2500 },
    category: { type: String, enum: SERVICE_CATEGORIES, required: true, index: true },
    location: { type: String, trim: true, maxlength: 140, default: "" },
    remoteAvailable: { type: Boolean, default: true },
    pricingMode: { type: String, enum: ["fixed", "starting_at", "quote"], default: "quote" },
    /** Stored in integer kobo. Never floats. Discovery/lead generation only — no payment processing. */
    priceKobo: { type: Number, min: 0, default: 0, validate: { validator: Number.isInteger, message: "Amount must be integer kobo." } },
    currency: { type: String, enum: ["NGN"], default: "NGN" },
    deliveryExpectations: { type: String, trim: true, maxlength: 500, default: "" },
    portfolioUrl: { type: String, trim: true, maxlength: 500, default: "" },
    status: { type: String, enum: ["draft", "published", "paused", "archived"], default: "published", index: true },
  },
  opts,
);
serviceListingSchema.index({ status: 1, category: 1, remoteAvailable: 1 });

export const serviceEnquirySchema = new Schema(
  {
    serviceId: { type: Schema.Types.ObjectId, ref: "ServiceListing", required: true, index: true },
    providerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    requesterId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    message: { type: String, required: true, trim: true, maxlength: 1500 },
    budgetNote: { type: String, trim: true, maxlength: 200, default: "" },
    status: { type: String, enum: ["new", "replied", "accepted", "closed"], default: "new", index: true },
    providerReply: { type: String, trim: true, maxlength: 1500, default: "" },
  },
  opts,
);

/* ---------------- PHASE 3: ACADEMY, MENTORSHIP, PASSPORT, COMMUNITY, VOLUNTEERING ---------------- */

export const courseSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    slug: { type: String, required: true, unique: true, index: true },
    description: { type: String, required: true, trim: true, maxlength: 3000 },
    category: { type: String, enum: ACADEMY_CATEGORIES, required: true, index: true },
    instructorName: { type: String, required: true, trim: true, maxlength: 120 },
    instructorUserId: { type: Schema.Types.ObjectId, ref: "User" },
    objectives: { type: [{ type: String, trim: true, maxlength: 200 }], default: [] },
    durationLabel: { type: String, trim: true, maxlength: 80, default: "" },
    level: { type: String, enum: ["beginner", "intermediate", "advanced"], default: "beginner" },
    /** Never claim accreditation unless explicitly verified and approved. */
    accredited: { type: Boolean, default: false },
    certificateAvailable: { type: Boolean, default: false },
    status: { type: String, enum: ["draft", "published", "archived"], default: "draft", index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  opts,
);

export const courseLessonSchema = new Schema(
  {
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    order: { type: Number, required: true, min: 1 },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    content: { type: String, trim: true, maxlength: 8000, default: "" },
    videoUrl: { type: String, trim: true, maxlength: 500, default: "" },
    resourceUrl: { type: String, trim: true, maxlength: 500, default: "" },
    durationMinutes: { type: Number, min: 0, max: 600, default: 0 },
  },
  opts,
);
courseLessonSchema.index({ courseId: 1, order: 1 }, { unique: true });

export const courseEnrollmentSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    completedLessonIds: { type: [{ type: Schema.Types.ObjectId, ref: "CourseLesson" }], default: [] },
    progressPercent: { type: Number, min: 0, max: 100, default: 0 },
    status: { type: String, enum: ["enrolled", "completed"], default: "enrolled", index: true },
    completedAt: Date,
    certificateCode: { type: String, sparse: true },
  },
  opts,
);
courseEnrollmentSchema.index({ userId: 1, courseId: 1 }, { unique: true });

export const mentorProfileSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    headline: { type: String, required: true, trim: true, maxlength: 140 },
    background: { type: String, required: true, trim: true, maxlength: 2000 },
    expertise: { type: [{ type: String, trim: true, maxlength: 80 }], default: [] },
    industries: { type: [{ type: String, trim: true, maxlength: 80 }], default: [] },
    mentorshipAreas: { type: [{ type: String, trim: true, maxlength: 80 }], default: [] },
    format: { type: String, enum: ["virtual", "in_person", "hybrid"], default: "virtual" },
    availability: { type: String, trim: true, maxlength: 200, default: "" },
    capacity: { type: Number, min: 1, max: 50, default: 3 },
    status: { type: String, enum: ["pending_review", "approved", "paused", "suspended"], default: "pending_review", index: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: "User" },
    approvedAt: Date,
  },
  opts,
);

export const mentorshipRequestSchema = new Schema(
  {
    mentorUserId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    menteeUserId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    goals: { type: String, required: true, trim: true, maxlength: 1500 },
    areas: { type: [{ type: String, trim: true, maxlength: 80 }], default: [] },
    /** Minors automatically require coordinator safeguarding review before a mentor can accept. */
    requiresSafeguardingReview: { type: Boolean, default: false, index: true },
    safeguardingApprovedBy: { type: Schema.Types.ObjectId, ref: "User" },
    safeguardingApprovedAt: Date,
    status: {
      type: String,
      enum: ["pending", "safeguarding_review", "accepted", "declined", "completed", "cancelled"],
      default: "pending",
      index: true,
    },
    mentorNote: { type: String, trim: true, maxlength: 600, default: "" },
    coordinatorNote: { type: String, trim: true, maxlength: 600, default: "" },
  },
  opts,
);
mentorshipRequestSchema.index({ mentorUserId: 1, menteeUserId: 1, status: 1 });

export const achievementSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: { type: String, enum: ACHIEVEMENT_TYPES, required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    issuer: { type: String, trim: true, maxlength: 140, default: "" },
    description: { type: String, trim: true, maxlength: 1000, default: "" },
    evidenceUrl: { type: String, trim: true, maxlength: 500, default: "" },
    achievedAt: { type: Date, required: true, default: Date.now },
    visibility: { type: String, enum: ["private", "community", "public"], default: "private", index: true },
    verified: { type: Boolean, default: false },
    verifiedBy: { type: Schema.Types.ObjectId, ref: "User" },
    sourceRef: { type: String, trim: true, maxlength: 120, default: "" },
  },
  opts,
);

export const communitySpaceSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    slug: { type: String, required: true, unique: true, index: true },
    description: { type: String, trim: true, maxlength: 500, default: "" },
    category: { type: String, trim: true, maxlength: 60, default: "General" },
    rules: { type: String, trim: true, maxlength: 1500, default: "" },
    status: { type: String, enum: ["active", "archived"], default: "active", index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  opts,
);

export const communityPostSchema = new Schema(
  {
    spaceId: { type: Schema.Types.ObjectId, ref: "CommunitySpace", required: true, index: true },
    authorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    body: { type: String, required: true, trim: true, maxlength: 4000 },
    resourceUrl: { type: String, trim: true, maxlength: 500, default: "" },
    isAnnouncement: { type: Boolean, default: false },
    reactionUserIds: { type: [{ type: Schema.Types.ObjectId, ref: "User" }], default: [] },
    commentCount: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: ["published", "hidden", "removed"], default: "published", index: true },
  },
  opts,
);
communityPostSchema.index({ spaceId: 1, status: 1, createdAt: -1 });

export const communityCommentSchema = new Schema(
  {
    postId: { type: Schema.Types.ObjectId, ref: "CommunityPost", required: true, index: true },
    authorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    body: { type: String, required: true, trim: true, maxlength: 1500 },
    status: { type: String, enum: ["published", "hidden", "removed"], default: "published", index: true },
  },
  opts,
);

export const communityReportSchema = new Schema(
  {
    reporterId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    targetType: {
      type: String,
      enum: ["post", "comment", "opportunity", "business", "service", "mentor", "profile"],
      required: true,
      index: true,
    },
    targetId: { type: String, required: true, trim: true, maxlength: 80, index: true },
    reason: { type: String, enum: REPORT_REASONS, required: true },
    details: { type: String, trim: true, maxlength: 1500, default: "" },
    status: { type: String, enum: ["open", "reviewing", "resolved", "dismissed"], default: "open", index: true },
    resolutionNote: { type: String, trim: true, maxlength: 800, default: "" },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User" },
    reviewedAt: Date,
  },
  opts,
);

export const volunteerInitiativeSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    slug: { type: String, required: true, unique: true, index: true },
    description: { type: String, required: true, trim: true, maxlength: 3000 },
    category: { type: String, enum: VOLUNTEER_CATEGORIES, required: true, index: true },
    location: { type: String, trim: true, maxlength: 140, default: "" },
    requirements: { type: String, trim: true, maxlength: 1000, default: "" },
    teamSize: { type: Number, min: 0, max: 5000, default: 0 },
    startsAt: Date,
    endsAt: Date,
    submittedBy: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    status: { type: String, enum: ["pending_review", "open", "active", "closed", "rejected"], default: "pending_review", index: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  opts,
);

export const volunteerApplicationSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    initiativeId: { type: Schema.Types.ObjectId, ref: "VolunteerInitiative", required: true, index: true },
    motivation: { type: String, trim: true, maxlength: 1200, default: "" },
    skillsNote: { type: String, trim: true, maxlength: 500, default: "" },
    status: { type: String, enum: ["applied", "approved", "declined", "completed"], default: "applied", index: true },
  },
  opts,
);
volunteerApplicationSchema.index({ userId: 1, initiativeId: 1 }, { unique: true });

/* ---------------- PHASE 4: ENTERPRISE (SEPARATE FROM CHURCH FINANCE) ---------------- */

export const projectRequestSchema = new Schema(
  {
    requesterId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    organisationName: { type: String, required: true, trim: true, maxlength: 160 },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, required: true, trim: true, maxlength: 3500 },
    scope: { type: String, trim: true, maxlength: 2000, default: "" },
    deliverables: { type: String, trim: true, maxlength: 2000, default: "" },
    category: { type: String, enum: ENTERPRISE_CATEGORIES, required: true, index: true },
    requiredSkills: { type: [{ type: String, trim: true, maxlength: 60 }], default: [] },
    budgetMinKobo: { type: Number, min: 0, default: 0, validate: { validator: Number.isInteger, message: "Budget must be integer kobo." } },
    budgetMaxKobo: { type: Number, min: 0, default: 0, validate: { validator: Number.isInteger, message: "Budget must be integer kobo." } },
    currency: { type: String, enum: ["NGN"], default: "NGN" },
    timeline: { type: String, trim: true, maxlength: 120, default: "" },
    documentUrl: { type: String, trim: true, maxlength: 500, default: "" },
    contactEmail: { type: String, trim: true, maxlength: 140, default: "" },
    status: {
      type: String,
      enum: ["submitted", "under_review", "open_for_proposals", "assigned", "closed", "rejected"],
      default: "submitted",
      index: true,
    },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User" },
    reviewNote: { type: String, trim: true, maxlength: 800, default: "" },
  },
  opts,
);

export const projectProposalSchema = new Schema(
  {
    requestId: { type: Schema.Types.ObjectId, ref: "ProjectRequest", required: true, index: true },
    applicantId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    solution: { type: String, required: true, trim: true, maxlength: 3000 },
    scopeOfWork: { type: String, trim: true, maxlength: 2000, default: "" },
    deliverables: { type: String, trim: true, maxlength: 1500, default: "" },
    timeline: { type: String, trim: true, maxlength: 120, default: "" },
    proposedAmountKobo: { type: Number, min: 0, default: 0, validate: { validator: Number.isInteger, message: "Amount must be integer kobo." } },
    currency: { type: String, enum: ["NGN"], default: "NGN" },
    experience: { type: String, trim: true, maxlength: 1500, default: "" },
    portfolioUrl: { type: String, trim: true, maxlength: 500, default: "" },
    teamSummary: { type: String, trim: true, maxlength: 800, default: "" },
    status: { type: String, enum: ["submitted", "shortlisted", "accepted", "rejected"], default: "submitted", index: true },
  },
  opts,
);
projectProposalSchema.index({ requestId: 1, applicantId: 1 });

export const enterpriseProjectSchema = new Schema(
  {
    requestId: { type: Schema.Types.ObjectId, ref: "ProjectRequest", sparse: true },
    proposalId: { type: Schema.Types.ObjectId, ref: "ProjectProposal", sparse: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, trim: true, maxlength: 3000, default: "" },
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    leadUserId: { type: Schema.Types.ObjectId, ref: "User", index: true },
    teamUserIds: { type: [{ type: Schema.Types.ObjectId, ref: "User" }], default: [] },
    category: { type: String, enum: ENTERPRISE_CATEGORIES, required: true, index: true },
    status: { type: String, enum: ["planning", "active", "review", "completed", "on_hold", "cancelled"], default: "planning", index: true },
    contractValueKobo: { type: Number, min: 0, default: 0, validate: { validator: Number.isInteger, message: "Amount must be integer kobo." } },
    currency: { type: String, enum: ["NGN"], default: "NGN" },
    startedAt: Date,
    dueAt: Date,
    completedAt: Date,
  },
  opts,
);

export const projectMilestoneSchema = new Schema(
  {
    projectId: { type: Schema.Types.ObjectId, ref: "EnterpriseProject", required: true, index: true },
    order: { type: Number, required: true, min: 1 },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, trim: true, maxlength: 1000, default: "" },
    dueAt: Date,
    amountKobo: { type: Number, min: 0, default: 0, validate: { validator: Number.isInteger, message: "Amount must be integer kobo." } },
    currency: { type: String, enum: ["NGN"], default: "NGN" },
    deliverableUrl: { type: String, trim: true, maxlength: 500, default: "" },
    status: { type: String, enum: ["pending", "in_progress", "submitted", "approved"], default: "pending", index: true },
  },
  opts,
);
projectMilestoneSchema.index({ projectId: 1, order: 1 }, { unique: true });

export const partnershipSchema = new Schema(
  {
    submittedBy: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    organisationName: { type: String, required: true, trim: true, maxlength: 160 },
    contactName: { type: String, required: true, trim: true, maxlength: 120 },
    contactEmail: { type: String, trim: true, maxlength: 140, default: "" },
    type: { type: String, enum: ["partnership", "sponsorship", "corporate", "grant"], required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, required: true, trim: true, maxlength: 2500 },
    proposedValueKobo: { type: Number, min: 0, default: 0, validate: { validator: Number.isInteger, message: "Amount must be integer kobo." } },
    currency: { type: String, enum: ["NGN"], default: "NGN" },
    status: { type: String, enum: ["submitted", "reviewing", "approved", "declined", "active", "ended"], default: "submitted", index: true },
    agreementNote: { type: String, trim: true, maxlength: 1000, default: "" },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  opts,
);

/** Strictly separate from church Remittance / Contribution / AdditionalLevy / PaymentTransaction. No payment processing. */
export const commercialRecordSchema = new Schema(
  {
    projectId: { type: Schema.Types.ObjectId, ref: "EnterpriseProject", index: true, sparse: true },
    partnershipId: { type: Schema.Types.ObjectId, ref: "Partnership", index: true, sparse: true },
    kind: { type: String, enum: ["budget", "invoice", "payment_confirmation", "expense"], required: true, index: true },
    reference: { type: String, required: true, trim: true, maxlength: 80, index: true },
    description: { type: String, required: true, trim: true, maxlength: 400 },
    amountKobo: { type: Number, required: true, min: 0, validate: { validator: Number.isInteger, message: "Amount must be integer kobo." } },
    currency: { type: String, enum: ["NGN"], default: "NGN" },
    status: { type: String, enum: ["draft", "issued", "confirmed", "settled", "void"], default: "draft", index: true },
    recordedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    confirmedBy: { type: Schema.Types.ObjectId, ref: "User" },
    recordedAt: { type: Date, default: Date.now },
  },
  opts,
);
