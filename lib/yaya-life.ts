/** Pure, client-safe YAYA Life constants, feature flags, validation helpers and formatters. */

export const YAYA_LIFE_MODULES = [
  "opportunities",
  "talent",
  "businesses",
  "services",
  "academy",
  "mentorship",
  "community",
  "passport",
  "volunteering",
  "enterprise",
] as const;

export type YayaLifeModule = (typeof YAYA_LIFE_MODULES)[number];

/** YAYA Life is opt-in until the rollout flag is enabled in the deployment environment. */
export function isYayaLifeEnabled(): boolean {
  return process.env.YAYA_LIFE_ENABLED === "true" || process.env.NEXT_PUBLIC_YAYA_LIFE_ENABLED === "true";
}

/** Per-module kill switch. Modules are on when YAYA Life is on unless explicitly set to "false". */
export function isYayaLifeModuleEnabled(mod: YayaLifeModule): boolean {
  if (!isYayaLifeEnabled()) return false;
  const key = `YAYA_LIFE_MODULE_${mod.toUpperCase()}`;
  const pubKey = `NEXT_PUBLIC_YAYA_LIFE_MODULE_${mod.toUpperCase()}`;
  return process.env[key] !== "false" && process.env[pubKey] !== "false";
}

/** Validates an internal relative redirect path to prevent open redirects. */
export function safeNextPath(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const s = raw.trim();
  if (!s.startsWith("/") || s.startsWith("//") || s.includes("\\") || /[\r\n]/.test(s)) return null;
  return s;
}

/** Allows only http(s) URLs or same-origin relative paths; blocks javascript:, data:, vbscript:, etc. */
export function safeUrl(raw: string | null | undefined): string {
  if (!raw) return "";
  const s = raw.trim();
  if (!s) return "";
  if (s.startsWith("/") && !s.startsWith("//") && !s.includes("\\")) return s;
  try {
    const u = new URL(s);
    if (u.protocol === "https:" || u.protocol === "http:") return u.toString();
  } catch {
    return "";
  }
  return "";
}

/** Escapes special regex characters so user search queries cannot cause ReDoS or injection. */
export function escapeRegex(raw: string): string {
  return raw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Trims, removes blanks, deduplicates (case-insensitive) and bounds tag/skill lists. */
export function cleanTags(items: string[] | undefined, max = 20, maxLen = 60): string[] {
  if (!Array.isArray(items)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const v = String(raw ?? "").trim().slice(0, maxLen);
    if (!v) continue;
    const k = v.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(v);
    if (out.length >= max) break;
  }
  return out;
}

/** Parses bounded pagination query params from a URL. */
export function parsePagination(searchParams: URLSearchParams, defaultLimit = 24, maxLimit = 60) {
  const pageRaw = Number(searchParams.get("page") || "1");
  const limitRaw = Number(searchParams.get("limit") || String(defaultLimit));
  const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1;
  const limit = Number.isFinite(limitRaw) && limitRaw >= 1 ? Math.min(Math.floor(limitRaw), maxLimit) : defaultLimit;
  return { page, limit, skip: (page - 1) * limit };
}

/** Computes a simple profile completion score (0–100) for the YAYA Life dashboard. */
export function computeProfileCompletion(p: {
  headline?: string;
  bio?: string;
  location?: string;
  skills?: string[];
  interests?: string[];
  industry?: string;
  portfolioUrl?: string;
  linkedinUrl?: string;
} | null | undefined): { percent: number; missing: string[] } {
  if (!p) return { percent: 0, missing: ["headline", "bio", "location", "skills", "interests", "industry", "portfolio/LinkedIn"] };
  const checks: [string, boolean][] = [
    ["headline", !!p.headline?.trim()],
    ["bio", !!p.bio?.trim()],
    ["location", !!p.location?.trim()],
    ["skills", Array.isArray(p.skills) && p.skills.length > 0],
    ["interests", Array.isArray(p.interests) && p.interests.length > 0],
    ["industry", !!p.industry?.trim()],
    ["portfolio/LinkedIn", !!(p.portfolioUrl?.trim() || p.linkedinUrl?.trim())],
  ];
  const done = checks.filter(([, ok]) => ok).length;
  return {
    percent: Math.round((done / checks.length) * 100),
    missing: checks.filter(([, ok]) => !ok).map(([name]) => name),
  };
}

/** Shared category and label definitions. */
export const OPPORTUNITY_CATEGORIES = [
  "employment",
  "remote_job",
  "internship",
  "scholarship",
  "grant",
  "fellowship",
  "training",
  "competition",
  "volunteer",
  "entrepreneurship",
  "conference",
  "professional_development",
  "leadership",
  "other",
] as const;

export const OPPORTUNITY_CATEGORY_LABELS: Record<(typeof OPPORTUNITY_CATEGORIES)[number], string> = {
  employment: "Employment",
  remote_job: "Remote job",
  internship: "Internship",
  scholarship: "Scholarship",
  grant: "Grant",
  fellowship: "Fellowship",
  training: "Training programme",
  competition: "Competition",
  volunteer: "Volunteering",
  entrepreneurship: "Entrepreneurship",
  conference: "Conference",
  professional_development: "Professional development",
  leadership: "Leadership",
  other: "Other",
};

export const BUSINESS_CATEGORIES = [
  "Technology",
  "Design & Media",
  "Consulting",
  "Education",
  "Fashion & Tailoring",
  "Food & Hospitality",
  "Construction & Engineering",
  "Health & Wellness",
  "Finance & Accounting",
  "Events & Logistics",
  "Retail & Trade",
  "Agriculture",
  "Other",
] as const;

export const BUSINESS_TIER_LABELS: Record<string, string> = {
  member_submitted: "Member-submitted",
  reviewed: "Reviewed",
  verified: "Verified",
  official_partner: "Official partner",
};

export const SERVICE_CATEGORIES = [
  "Software development",
  "Graphic design",
  "Website development",
  "Video editing",
  "Photography",
  "Event planning",
  "Digital marketing",
  "Writing",
  "Accounting",
  "Legal services",
  "Consulting",
  "Repairs",
  "Education & tutoring",
  "Fashion & tailoring",
  "Construction",
  "Other",
] as const;

export const ACADEMY_CATEGORIES = [
  "Technology",
  "Software development",
  "Business",
  "Entrepreneurship",
  "Leadership",
  "Communication",
  "Financial literacy",
  "Career development",
  "Creative skills",
  "Digital skills",
  "Personal development",
  "Certification prep",
] as const;

export const VOLUNTEER_CATEGORIES = [
  "Community development",
  "Technology projects",
  "Youth development",
  "Education",
  "Health awareness",
  "Environment",
  "Social impact",
  "Innovation challenge",
  "Church operations",
  "Other",
] as const;

export const ACHIEVEMENT_TYPES = [
  "course_completed",
  "skill_acquired",
  "certification",
  "mentorship",
  "volunteer_service",
  "leadership_role",
  "project_completed",
  "competition",
  "workshop",
  "community_contribution",
  "recognition",
  "other",
] as const;

export const ACHIEVEMENT_TYPE_LABELS: Record<(typeof ACHIEVEMENT_TYPES)[number], string> = {
  course_completed: "Course completed",
  skill_acquired: "Skill acquired",
  certification: "Certification",
  mentorship: "Mentorship",
  volunteer_service: "Volunteer service",
  leadership_role: "Leadership role",
  project_completed: "Project completed",
  competition: "Competition",
  workshop: "Workshop attended",
  community_contribution: "Community contribution",
  recognition: "Approved recognition",
  other: "Achievement",
};

export const REPORT_REASONS = [
  "harassment",
  "spam",
  "fraud",
  "impersonation",
  "inappropriate_content",
  "misleading_opportunity",
  "unsafe_behaviour",
  "other",
] as const;

export const REPORT_REASON_LABELS: Record<(typeof REPORT_REASONS)[number], string> = {
  harassment: "Harassment",
  spam: "Spam",
  fraud: "Fraud or scam",
  impersonation: "Impersonation",
  inappropriate_content: "Inappropriate content",
  misleading_opportunity: "Misleading opportunity",
  unsafe_behaviour: "Unsafe behaviour",
  other: "Other policy violation",
};

export const ENTERPRISE_CATEGORIES = [
  "Website development",
  "Software development",
  "Branding & design",
  "Digital marketing",
  "Consulting",
  "Creative production",
  "Technical implementation",
  "Business support",
  "Other",
] as const;

export function labelOf(s: string): string {
  return s.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}
