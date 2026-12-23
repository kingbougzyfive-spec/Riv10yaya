import crypto from "node:crypto";
import mongoose from "mongoose";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ApiError, getUser, requireApiUser, type SessionUser } from "./auth";
import { getDb } from "./db";
import { phoneKey } from "./ids";
import { isMinor } from "./members";
import { can, PERMS } from "./rbac";
import { slugify } from "./slug";
import { isYayaLifeEnabled, isYayaLifeModuleEnabled, safeUrl, type YayaLifeModule } from "./yaya-life";

/** Throws 404 in API handlers when YAYA Life (or a specific module) is disabled. */
export function assertYayaLifeModule(mod?: YayaLifeModule) {
  if (!isYayaLifeEnabled()) throw new ApiError(404, "YAYA Life is not available.");
  if (mod && !isYayaLifeModuleEnabled(mod)) throw new ApiError(404, "This YAYA Life module is not currently enabled.");
}

/** Triggers Next.js notFound() in Server Components when disabled. */
export function gateYayaLifePage(mod?: YayaLifeModule) {
  if (!isYayaLifeEnabled()) notFound();
  if (mod && !isYayaLifeModuleEnabled(mod)) notFound();
}

/** API guard combining feature-flag check + existing auth/RBAC enforcement. */
export async function requireYayaLifeApi(perm: keyof typeof PERMS = "yayaLifeProfile", mod?: YayaLifeModule): Promise<SessionUser> {
  assertYayaLifeModule(mod);
  return requireApiUser(PERMS[perm]);
}

/** Validates a MongoDB ObjectId parameter or throws 400. */
export function requireObjectId(id: string | null | undefined, label = "record"): string {
  if (!id || !mongoose.isValidObjectId(id)) throw new ApiError(400, `Invalid ${label} ID.`);
  return String(id);
}

/** Builds a collision-resistant slug using the repo's existing slugify helper. */
export function uniqueSlug(title: string): string {
  const suffix = crypto.randomBytes(3).toString("hex");
  return `${slugify(title)}-${suffix}`;
}

/** Zod schema for optional http(s) or relative URL fields (blocks javascript:/data:). */
export const optionalSafeUrl = z
  .string()
  .trim()
  .max(500)
  .optional()
  .default("")
  .refine((v) => v === "" || safeUrl(v) !== "", "Enter a valid http:// or https:// link.");

/** Links to an existing Member record (if any) without duplicating identity data. */
export async function findMemberForUser(user: Pick<SessionUser, "phone" | "email" | "role">) {
  const { Member } = await getDb();
  const key = user.phone ? phoneKey(user.phone) : "";
  if (key) {
    const byPhone = await Member.findOne({ $or: [{ phoneKey: key }, { oldPhoneKeys: key }] }, { _id: 1, dob: 1, parish: 1, area: 1, zone: 1 }).lean<any>();
    if (byPhone) return byPhone;
  }
  return null;
}

/** Safeguarding helper: returns true when the linked Member record belongs to an under-18 minor. */
export async function isUserMinor(userId: string): Promise<boolean> {
  const { User, Member } = await getDb();
  const u = await User.findById(userId, { phone: 1 }).lean<any>();
  if (!u?.phone) return false;
  const key = phoneKey(u.phone);
  if (!key) return false;
  const m = await Member.findOne({ $or: [{ phoneKey: key }, { oldPhoneKeys: key }] }, { dob: 1 }).lean<any>();
  return !!m && isMinor(m.dob);
}

/** Resolves display names for a list of User IDs in one query (never exposes email/phone/private fields). */
export async function userNamesMap(ids: Array<string | mongoose.Types.ObjectId | null | undefined>): Promise<Map<string, string>> {
  const clean = [...new Set(ids.filter((v): v is string | mongoose.Types.ObjectId => !!v && mongoose.isValidObjectId(String(v))).map(String))];
  const map = new Map<string, string>();
  if (!clean.length) return map;
  const { User } = await getDb();
  const users = await User.find({ _id: { $in: clean } }, { name: 1 }).lean<any[]>();
  for (const u of users) map.set(String(u._id), u.name || "Member");
  return map;
}

/** Returns public-safe viewer context for server pages. */
export async function getYayaLifeViewer() {
  const user = await getUser();
  return {
    user,
    isAdmin: !!user && can(user.role, "yayaLifeAdmin"),
    canModerate: !!user && can(user.role, "yayaLifeModerate"),
    canManageOpps: !!user && can(user.role, "yayaLifeOpportunities"),
    canManageDir: !!user && can(user.role, "yayaLifeDirectory"),
    canManageAcademy: !!user && can(user.role, "yayaLifeAcademy"),
    canManageMentorship: !!user && can(user.role, "yayaLifeMentorship"),
    canManageEnterprise: !!user && can(user.role, "yayaLifeEnterprise"),
  };
}
