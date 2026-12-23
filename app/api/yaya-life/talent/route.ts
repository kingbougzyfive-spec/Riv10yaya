import { handle } from "@/lib/api";
import { getUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { escapeRegex, parsePagination } from "@/lib/yaya-life";
import { assertYayaLifeModule, userNamesMap } from "@/lib/yaya-life-server";

export const dynamic = "force-dynamic";

export const GET = handle(async (req) => {
  assertYayaLifeModule("talent");
  const url = new URL(req.url);
  const { page, limit, skip } = parsePagination(url.searchParams);
  const q = (url.searchParams.get("q") || "").trim();
  const skill = (url.searchParams.get("skill") || "").trim();
  const industry = (url.searchParams.get("industry") || "").trim();
  const available = url.searchParams.get("available") === "1";

  const user = await getUser();
  const allowedVis = user ? ["public", "community"] : ["public"];

  const filter: Record<string, any> = {
    status: "published",
    visibility: { $in: allowedVis },
  };
  if (skill) filter.skills = { $regex: escapeRegex(skill), $options: "i" };
  if (industry) filter.industry = { $regex: escapeRegex(industry), $options: "i" };
  if (available) filter.availableForOpportunities = true;
  if (q) {
    const rx = { $regex: escapeRegex(q), $options: "i" };
    filter.$or = [{ headline: rx }, { bio: rx }, { industry: rx }, { skills: rx }, { location: rx }];
  }

  const db = await getDb();
  const [rows, total] = await Promise.all([
    db.YayaLifeProfile.find(filter)
      .select("userId headline bio location industry yearsExperience employmentStatus workArrangement portfolioUrl websiteUrl linkedinUrl githubUrl certifications projects achievementsSummary availableForCollab availableForOpportunities skills interests visibility")
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean<any[]>(),
    db.YayaLifeProfile.countDocuments(filter),
  ]);

  const names = await userNamesMap(rows.map((r) => r.userId));

  // Strictly public-safe projection: never exposes email, phone, home address, DOB, guardian, or pastoral data.
  return {
    rows: rows.map((r) => ({
      id: String(r._id),
      displayName: names.get(String(r.userId)) || "YAYA Member",
      headline: r.headline || "",
      bio: r.bio || "",
      location: r.location || "",
      industry: r.industry || "",
      yearsExperience: r.yearsExperience || 0,
      employmentStatus: r.employmentStatus || "",
      workArrangement: r.workArrangement || "",
      portfolioUrl: r.portfolioUrl || "",
      websiteUrl: r.websiteUrl || "",
      linkedinUrl: r.linkedinUrl || "",
      githubUrl: r.githubUrl || "",
      certifications: r.certifications || [],
      projects: (r.projects || []).slice(0, 6),
      availableForCollab: !!r.availableForCollab,
      availableForOpportunities: !!r.availableForOpportunities,
      skills: r.skills || [],
      visibility: r.visibility,
    })),
    total,
    page,
    limit,
  };
});
