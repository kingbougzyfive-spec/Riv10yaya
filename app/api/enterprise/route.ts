import { z } from "zod";
import { audit, handle } from "@/lib/api";
import { ApiError } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { toKobo } from "@/lib/money";
import { can } from "@/lib/rbac";
import { cleanTags, ENTERPRISE_CATEGORIES, safeUrl } from "@/lib/yaya-life";
import { optionalSafeUrl, requireObjectId, requireYayaLifeApi, userNamesMap } from "@/lib/yaya-life-server";

export const dynamic = "force-dynamic";

/** Enterprise commercial ecosystem API. Strictly separate from church Remittance / Contribution / PaymentTransaction collections. */
export const GET = handle(async () => {
  const user = await requireYayaLifeApi("yayaLifeProfile", "enterprise");
  const isEnterpriseAdmin = can(user.role, "yayaLifeEnterprise");
  const db = await getDb();

  const [requests, proposals, projects, milestones, partnerships, commercialRecords] = await Promise.all([
    db.ProjectRequest.find(
      isEnterpriseAdmin ? {} : { $or: [{ status: "open_for_proposals" }, { requesterId: user.id }] },
    ).sort({ createdAt: -1 }).limit(50).lean<any[]>(),
    db.ProjectProposal.find(isEnterpriseAdmin ? {} : { applicantId: user.id }).sort({ createdAt: -1 }).limit(50).lean<any[]>(),
    db.EnterpriseProject.find(
      isEnterpriseAdmin ? {} : { $or: [{ ownerId: user.id }, { leadUserId: user.id }, { teamUserIds: user.id }] },
    ).sort({ createdAt: -1 }).limit(50).lean<any[]>(),
    isEnterpriseAdmin ? db.ProjectMilestone.find().sort({ order: 1 }).limit(200).lean<any[]>() : Promise.resolve([]),
    db.Partnership.find(isEnterpriseAdmin ? {} : { submittedBy: user.id }).sort({ createdAt: -1 }).limit(50).lean<any[]>(),
    isEnterpriseAdmin ? db.CommercialRecord.find().sort({ recordedAt: -1 }).limit(100).lean<any[]>() : Promise.resolve([]),
  ]);

  const names = await userNamesMap([
    ...requests.map((r) => r.requesterId),
    ...proposals.map((p) => p.applicantId),
    ...projects.flatMap((p) => [p.ownerId, p.leadUserId, ...(p.teamUserIds || [])]),
  ]);

  const totals = isEnterpriseAdmin
    ? commercialRecords.reduce(
        (acc, r) => {
          if (r.status === "void") return acc;
          if (r.kind === "budget") acc.budgetKobo += r.amountKobo || 0;
          if (r.kind === "invoice") acc.invoicedKobo += r.amountKobo || 0;
          if (r.kind === "payment_confirmation" && (r.status === "confirmed" || r.status === "settled")) acc.confirmedKobo += r.amountKobo || 0;
          if (r.kind === "expense") acc.expenseKobo += r.amountKobo || 0;
          return acc;
        },
        { budgetKobo: 0, invoicedKobo: 0, confirmedKobo: 0, expenseKobo: 0 },
      )
    : null;

  const msMap = new Map<string, any[]>();
  for (const m of milestones) {
    const k = String(m.projectId);
    const arr = msMap.get(k) || [];
    arr.push({
      id: String(m._id),
      order: m.order,
      title: m.title,
      description: m.description || "",
      dueAt: m.dueAt,
      amountKobo: m.amountKobo || 0,
      status: m.status,
      deliverableUrl: m.deliverableUrl || "",
    });
    msMap.set(k, arr);
  }

  return {
    isEnterpriseAdmin,
    requests: requests.map((r) => ({
      id: String(r._id),
      organisationName: r.organisationName,
      requesterName: names.get(String(r.requesterId)) || "Member",
      title: r.title,
      description: r.description,
      scope: r.scope || "",
      deliverables: r.deliverables || "",
      category: r.category,
      requiredSkills: r.requiredSkills || [],
      budgetMinKobo: r.budgetMinKobo || 0,
      budgetMaxKobo: r.budgetMaxKobo || 0,
      currency: r.currency || "NGN",
      timeline: r.timeline || "",
      status: r.status,
      createdAt: r.createdAt,
    })),
    proposals: proposals.map((p) => ({
      id: String(p._id),
      requestId: String(p.requestId),
      applicantName: names.get(String(p.applicantId)) || "Applicant",
      solution: p.solution,
      timeline: p.timeline || "",
      proposedAmountKobo: p.proposedAmountKobo || 0,
      currency: p.currency || "NGN",
      portfolioUrl: p.portfolioUrl || "",
      status: p.status,
      createdAt: p.createdAt,
    })),
    projects: projects.map((p) => ({
      id: String(p._id),
      title: p.title,
      description: p.description || "",
      category: p.category,
      ownerName: names.get(String(p.ownerId)) || "Owner",
      leadName: p.leadUserId ? names.get(String(p.leadUserId)) || "" : "",
      teamNames: (p.teamUserIds || []).map((id: any) => names.get(String(id)) || "Member"),
      contractValueKobo: p.contractValueKobo || 0,
      currency: p.currency || "NGN",
      status: p.status,
      milestones: msMap.get(String(p._id)) || [],
    })),
    partnerships: partnerships.map((p) => ({
      id: String(p._id),
      organisationName: p.organisationName,
      contactName: p.contactName,
      type: p.type,
      title: p.title,
      description: p.description,
      proposedValueKobo: p.proposedValueKobo || 0,
      currency: p.currency || "NGN",
      status: p.status,
      agreementNote: p.agreementNote || "",
      createdAt: p.createdAt,
    })),
    commercialRecords: isEnterpriseAdmin
      ? commercialRecords.map((r) => ({
          id: String(r._id),
          kind: r.kind,
          reference: r.reference,
          description: r.description,
          amountKobo: r.amountKobo || 0,
          currency: r.currency || "NGN",
          status: r.status,
          recordedAt: r.recordedAt,
        }))
      : [],
    commercialTotals: totals,
  };
});

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("submit_request"),
    organisationName: z.string().trim().min(2).max(160),
    title: z.string().trim().min(3).max(160),
    description: z.string().trim().min(10).max(3500),
    scope: z.string().trim().max(2000).optional().default(""),
    deliverables: z.string().trim().max(2000).optional().default(""),
    category: z.enum(ENTERPRISE_CATEGORIES),
    requiredSkills: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
    budgetMinNaira: z.number().min(0).max(1_000_000_000).optional().default(0),
    budgetMaxNaira: z.number().min(0).max(1_000_000_000).optional().default(0),
    timeline: z.string().trim().max(120).optional().default(""),
    documentUrl: optionalSafeUrl,
    contactEmail: z.string().trim().max(140).optional().default(""),
  }),
  z.object({
    action: z.literal("submit_proposal"),
    requestId: z.string(),
    solution: z.string().trim().min(10).max(3000),
    scopeOfWork: z.string().trim().max(2000).optional().default(""),
    deliverables: z.string().trim().max(1500).optional().default(""),
    timeline: z.string().trim().max(120).optional().default(""),
    proposedAmountNaira: z.number().min(0).max(1_000_000_000).optional().default(0),
    experience: z.string().trim().max(1500).optional().default(""),
    portfolioUrl: optionalSafeUrl,
    teamSummary: z.string().trim().max(800).optional().default(""),
  }),
  z.object({
    action: z.literal("submit_partnership"),
    organisationName: z.string().trim().min(2).max(160),
    contactName: z.string().trim().min(2).max(120),
    contactEmail: z.string().trim().max(140).optional().default(""),
    type: z.enum(["partnership", "sponsorship", "corporate", "grant"]),
    title: z.string().trim().min(3).max(160),
    description: z.string().trim().min(10).max(2500),
    proposedValueNaira: z.number().min(0).max(1_000_000_000).optional().default(0),
  }),
  // Admin-only actions below:
  z.object({
    action: z.literal("review_request"),
    requestId: z.string(),
    status: z.enum(["under_review", "open_for_proposals", "assigned", "closed", "rejected"]),
    reviewNote: z.string().trim().max(800).optional().default(""),
  }),
  z.object({
    action: z.literal("review_proposal"),
    proposalId: z.string(),
    status: z.enum(["shortlisted", "accepted", "rejected"]),
  }),
  z.object({
    action: z.literal("review_partnership"),
    partnershipId: z.string(),
    status: z.enum(["reviewing", "approved", "declined", "active", "ended"]),
    agreementNote: z.string().trim().max(1000).optional().default(""),
  }),
  z.object({
    action: z.literal("create_project"),
    title: z.string().trim().min(3).max(160),
    description: z.string().trim().max(3000).optional().default(""),
    category: z.enum(ENTERPRISE_CATEGORIES),
    contractValueNaira: z.number().min(0).max(1_000_000_000).optional().default(0),
    requestId: z.string().optional().default(""),
  }),
  z.object({
    action: z.literal("record_commercial"),
    projectId: z.string().optional().default(""),
    partnershipId: z.string().optional().default(""),
    kind: z.enum(["budget", "invoice", "payment_confirmation", "expense"]),
    reference: z.string().trim().min(2).max(80),
    description: z.string().trim().min(3).max(400),
    amountNaira: z.number().min(0).max(1_000_000_000),
    status: z.enum(["draft", "issued", "confirmed", "settled", "void"]).default("draft"),
  }),
]);

export const POST = handle(async (req) => {
  const user = await requireYayaLifeApi("yayaLifeProfile", "enterprise");
  const data = actionSchema.parse(await req.json());
  const db = await getDb();

  if (data.action === "submit_request") {
    const doc = await db.ProjectRequest.create({
      requesterId: user.id,
      organisationName: data.organisationName,
      title: data.title,
      description: data.description,
      scope: data.scope,
      deliverables: data.deliverables,
      category: data.category,
      requiredSkills: cleanTags(data.requiredSkills, 20, 60),
      budgetMinKobo: toKobo(data.budgetMinNaira),
      budgetMaxKobo: toKobo(data.budgetMaxNaira),
      currency: "NGN",
      timeline: data.timeline,
      documentUrl: safeUrl(data.documentUrl),
      contactEmail: data.contactEmail,
      status: "submitted",
    });
    await audit(user, "enterprise.request_submit", doc.title, { entity: "project_request", entityId: String(doc._id) }, req);
    return { ok: true, id: String(doc._id) };
  }

  if (data.action === "submit_proposal") {
    const rid = requireObjectId(data.requestId, "project request");
    const pr = await db.ProjectRequest.findOne({ _id: rid, status: "open_for_proposals" }).lean<any>();
    if (!pr) throw new ApiError(404, "This project request is not currently open for proposals.");
    const doc = await db.ProjectProposal.create({
      requestId: rid,
      applicantId: user.id,
      solution: data.solution,
      scopeOfWork: data.scopeOfWork,
      deliverables: data.deliverables,
      timeline: data.timeline,
      proposedAmountKobo: toKobo(data.proposedAmountNaira),
      currency: "NGN",
      experience: data.experience,
      portfolioUrl: safeUrl(data.portfolioUrl),
      teamSummary: data.teamSummary,
      status: "submitted",
    });
    await audit(user, "enterprise.proposal_submit", pr.title, { entity: "project_proposal", entityId: String(doc._id) }, req);
    return { ok: true, id: String(doc._id) };
  }

  if (data.action === "submit_partnership") {
    const doc = await db.Partnership.create({
      submittedBy: user.id,
      organisationName: data.organisationName,
      contactName: data.contactName,
      contactEmail: data.contactEmail,
      type: data.type,
      title: data.title,
      description: data.description,
      proposedValueKobo: toKobo(data.proposedValueNaira),
      currency: "NGN",
      status: "submitted",
    });
    await audit(user, "enterprise.partnership_submit", doc.title, { entity: "partnership", entityId: String(doc._id) }, req);
    return { ok: true, id: String(doc._id) };
  }

  if (!can(user.role, "yayaLifeEnterprise")) {
    throw new ApiError(403, "Only Enterprise administrators can perform this action.");
  }

  if (data.action === "review_request") {
    const rid = requireObjectId(data.requestId, "project request");
    const r = await db.ProjectRequest.findById(rid);
    if (!r) throw new ApiError(404, "Project request not found.");
    r.status = data.status;
    r.reviewNote = data.reviewNote;
    r.reviewedBy = user.id;
    await r.save();
    await audit(user, "enterprise.request_review", r.title, { entity: "project_request", entityId: rid, after: { status: data.status } }, req);
    return { ok: true };
  }

  if (data.action === "review_proposal") {
    const pid = requireObjectId(data.proposalId, "proposal");
    const p = await db.ProjectProposal.findById(pid);
    if (!p) throw new ApiError(404, "Proposal not found.");
    p.status = data.status;
    await p.save();
    await audit(user, "enterprise.proposal_review", pid, { entity: "project_proposal", entityId: pid, after: { status: data.status } }, req);
    return { ok: true };
  }

  if (data.action === "review_partnership") {
    const pid = requireObjectId(data.partnershipId, "partnership");
    const p = await db.Partnership.findById(pid);
    if (!p) throw new ApiError(404, "Partnership not found.");
    p.status = data.status;
    if (data.agreementNote) p.agreementNote = data.agreementNote;
    p.reviewedBy = user.id;
    await p.save();
    await audit(user, "enterprise.partnership_review", p.title, { entity: "partnership", entityId: pid, after: { status: data.status } }, req);
    return { ok: true };
  }

  if (data.action === "create_project") {
    const doc = await db.EnterpriseProject.create({
      title: data.title,
      description: data.description,
      category: data.category,
      ownerId: user.id,
      leadUserId: user.id,
      contractValueKobo: toKobo(data.contractValueNaira),
      currency: "NGN",
      status: "planning",
      ...(data.requestId ? { requestId: requireObjectId(data.requestId, "request") } : {}),
    });
    await audit(user, "enterprise.project_create", doc.title, { entity: "enterprise_project", entityId: String(doc._id) }, req);
    return { ok: true, id: String(doc._id) };
  }

  const doc = await db.CommercialRecord.create({
    ...(data.projectId ? { projectId: requireObjectId(data.projectId, "project") } : {}),
    ...(data.partnershipId ? { partnershipId: requireObjectId(data.partnershipId, "partnership") } : {}),
    kind: data.kind,
    reference: data.reference,
    description: data.description,
    amountKobo: toKobo(data.amountNaira),
    currency: "NGN",
    status: data.status,
    recordedBy: user.id,
    confirmedBy: data.status === "confirmed" || data.status === "settled" ? user.id : undefined,
    recordedAt: new Date(),
  });
  await audit(user, "enterprise.commercial_record", doc.reference, { entity: "commercial_record", entityId: String(doc._id), after: { kind: doc.kind, amountKobo: doc.amountKobo, status: doc.status } }, req);
  return { ok: true, id: String(doc._id) };
});
