import { z } from "zod";
import { audit, handle } from "@/lib/api";
import { getDb } from "@/lib/db";
import { cleanTags, safeUrl } from "@/lib/yaya-life";
import { findMemberForUser, optionalSafeUrl, requireYayaLifeApi } from "@/lib/yaya-life-server";

export const dynamic = "force-dynamic";

export const GET = handle(async () => {
  const user = await requireYayaLifeApi("yayaLifeProfile");
  const { YayaLifeProfile } = await getDb();
  const p = await YayaLifeProfile.findOne({ userId: user.id }).lean<any>();
  return {
    profile: p
      ? {
          headline: p.headline ?? "",
          bio: p.bio ?? "",
          location: p.location ?? "",
          industry: p.industry ?? "",
          yearsExperience: p.yearsExperience ?? 0,
          employmentStatus: p.employmentStatus ?? "",
          workArrangement: p.workArrangement ?? "",
          portfolioUrl: p.portfolioUrl ?? "",
          websiteUrl: p.websiteUrl ?? "",
          linkedinUrl: p.linkedinUrl ?? "",
          githubUrl: p.githubUrl ?? "",
          certifications: p.certifications ?? [],
          projects: (p.projects ?? []).map((x: any) => ({
            title: x.title ?? "",
            description: x.description ?? "",
            url: x.url ?? "",
          })),
          achievementsSummary: p.achievementsSummary ?? "",
          availableForCollab: !!p.availableForCollab,
          availableForOpportunities: !!p.availableForOpportunities,
          skills: p.skills ?? [],
          interests: p.interests ?? [],
          visibility: p.visibility ?? "private",
          status: p.status ?? "draft",
        }
      : null,
  };
});

const projectInput = z.object({
  title: z.string().trim().min(1).max(100),
  description: z.string().trim().max(400).optional().default(""),
  url: optionalSafeUrl,
});

const input = z
  .object({
    headline: z.string().trim().max(120).default(""),
    bio: z.string().trim().max(1200).default(""),
    location: z.string().trim().max(120).default(""),
    industry: z.string().trim().max(80).default(""),
    yearsExperience: z.number().int().min(0).max(70).default(0),
    employmentStatus: z.enum(["", "student", "employed", "self_employed", "seeking", "intern", "freelancer"]).default(""),
    workArrangement: z.enum(["", "remote", "hybrid", "onsite", "flexible"]).default(""),
    portfolioUrl: optionalSafeUrl,
    websiteUrl: optionalSafeUrl,
    linkedinUrl: optionalSafeUrl,
    githubUrl: optionalSafeUrl,
    certifications: z.array(z.string().trim().min(1).max(120)).max(20).default([]),
    projects: z.array(projectInput).max(12).default([]),
    achievementsSummary: z.string().trim().max(800).default(""),
    availableForCollab: z.boolean().default(false),
    availableForOpportunities: z.boolean().default(false),
    skills: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
    interests: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
    visibility: z.enum(["private", "community", "public"]).default("private"),
    status: z.enum(["draft", "published"]).default("draft"),
  })
  .strict();

export const PATCH = handle(async (req) => {
  const user = await requireYayaLifeApi("yayaLifeProfile");
  const data = input.parse(await req.json());
  const member = await findMemberForUser(user);
  const clean = {
    ...data,
    portfolioUrl: safeUrl(data.portfolioUrl),
    websiteUrl: safeUrl(data.websiteUrl),
    linkedinUrl: safeUrl(data.linkedinUrl),
    githubUrl: safeUrl(data.githubUrl),
    projects: data.projects.map((p) => ({
      title: p.title.trim(),
      description: (p.description ?? "").trim(),
      url: safeUrl(p.url),
    })),
    certifications: cleanTags(data.certifications, 20, 120),
    skills: cleanTags(data.skills, 20, 60),
    interests: cleanTags(data.interests, 20, 60),
    ...(member?._id ? { memberId: member._id } : {}),
  };
  const { YayaLifeProfile } = await getDb();
  await YayaLifeProfile.findOneAndUpdate(
    { userId: user.id },
    { $set: clean, $setOnInsert: { userId: user.id } },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
  );
  await audit(user, "yaya_life.profile_update", user.id, { entity: "yaya_life_profile", entityId: user.id }, req);
  return { ok: true };
});
