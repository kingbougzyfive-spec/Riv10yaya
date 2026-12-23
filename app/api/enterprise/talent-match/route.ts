import { handle } from "@/lib/api";
import { getDb } from "@/lib/db";
import { escapeRegex } from "@/lib/yaya-life";
import { requireYayaLifeApi, userNamesMap } from "@/lib/yaya-life-server";

export const dynamic = "force-dynamic";

/** Enterprise talent matching. Strictly respects published/community visibility and hides private member data. */
export const GET = handle(async (req) => {
  await requireYayaLifeApi("yayaLifeEnterprise", "enterprise");
  const url = new URL(req.url);
  const skill = (url.searchParams.get("skill") || "").trim();
  const industry = (url.searchParams.get("industry") || "").trim();

  const filter: Record<string, any> = {
    status: "published",
    visibility: { $in: ["public", "community"] },
  };
  if (skill) filter.skills = { $regex: escapeRegex(skill), $options: "i" };
  if (industry) filter.industry = { $regex: escapeRegex(industry), $options: "i" };

  const { YayaLifeProfile } = await getDb();
  const rows = await YayaLifeProfile.find(filter)
    .select("userId headline industry yearsExperience skills availableForOpportunities availableForCollab portfolioUrl")
    .sort({ availableForOpportunities: -1, yearsExperience: -1 })
    .limit(40)
    .lean<any[]>();
  const names = await userNamesMap(rows.map((r) => r.userId));

  return {
    matches: rows.map((r) => ({
      id: String(r._id),
      displayName: names.get(String(r.userId)) || "Member",
      headline: r.headline || "",
      industry: r.industry || "",
      yearsExperience: r.yearsExperience || 0,
      skills: r.skills || [],
      availableForOpportunities: !!r.availableForOpportunities,
      availableForCollab: !!r.availableForCollab,
      portfolioUrl: r.portfolioUrl || "",
    })),
  };
});
