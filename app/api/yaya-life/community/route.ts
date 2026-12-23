import { z } from "zod";
import { audit, handle } from "@/lib/api";
import { ApiError, getUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { can } from "@/lib/rbac";
import { safeUrl } from "@/lib/yaya-life";
import { assertYayaLifeModule, optionalSafeUrl, requireObjectId, requireYayaLifeApi, uniqueSlug, userNamesMap } from "@/lib/yaya-life-server";

export const dynamic = "force-dynamic";

export const GET = handle(async (req) => {
  assertYayaLifeModule("community");
  const url = new URL(req.url);
  const spaceId = url.searchParams.get("spaceId") || "";
  const db = await getDb();
  const user = await getUser();
  const spaces = await db.CommunitySpace.find({ status: "active" }).sort({ name: 1 }).lean<any[]>();
  const postFilter: Record<string, any> = { status: "published" };
  if (spaceId) postFilter.spaceId = requireObjectId(spaceId, "space");
  const posts = await db.CommunityPost.find(postFilter).sort({ isAnnouncement: -1, createdAt: -1 }).limit(50).lean<any[]>();
  const comments = posts.length
    ? await db.CommunityComment.find({ postId: { $in: posts.map((p) => p._id) }, status: "published" }).sort({ createdAt: 1 }).lean<any[]>()
    : [];
  const names = await userNamesMap([...posts.map((p) => p.authorId), ...comments.map((c) => c.authorId)]);
  const spaceMap = new Map(spaces.map((s) => [String(s._id), s.name]));
  const commentMap = new Map<string, any[]>();
  for (const c of comments) {
    const k = String(c.postId);
    const arr = commentMap.get(k) || [];
    arr.push({ id: String(c._id), authorName: names.get(String(c.authorId)) || "Member", body: c.body, createdAt: c.createdAt });
    commentMap.set(k, arr);
  }

  return {
    spaces: spaces.map((s) => ({
      id: String(s._id),
      slug: s.slug,
      name: s.name,
      description: s.description || "",
      category: s.category || "General",
      rules: s.rules || "",
    })),
    posts: posts.map((p) => ({
      id: String(p._id),
      spaceId: String(p.spaceId),
      spaceName: spaceMap.get(String(p.spaceId)) || "Community",
      authorName: names.get(String(p.authorId)) || "Member",
      title: p.title,
      body: p.body,
      resourceUrl: p.resourceUrl || "",
      isAnnouncement: !!p.isAnnouncement,
      reactions: (p.reactionUserIds || []).length,
      reacted: !!user && (p.reactionUserIds || []).some((id: any) => String(id) === user.id),
      comments: commentMap.get(String(p._id)) || [],
      createdAt: p.createdAt,
    })),
  };
});

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create_space"),
    name: z.string().trim().min(2).max(80),
    description: z.string().trim().max(500).optional().default(""),
    category: z.string().trim().max(60).optional().default("General"),
    rules: z.string().trim().max(1500).optional().default(""),
  }),
  z.object({
    action: z.literal("create_post"),
    spaceId: z.string(),
    title: z.string().trim().min(3).max(160),
    body: z.string().trim().min(5).max(4000),
    resourceUrl: optionalSafeUrl,
    isAnnouncement: z.boolean().optional().default(false),
  }),
  z.object({
    action: z.literal("comment"),
    postId: z.string(),
    body: z.string().trim().min(1).max(1500),
  }),
  z.object({
    action: z.literal("react"),
    postId: z.string(),
  }),
]);

export const POST = handle(async (req) => {
  const user = await requireYayaLifeApi("yayaLifeProfile", "community");
  const data = actionSchema.parse(await req.json());
  const db = await getDb();

  if (data.action === "create_space") {
    if (!can(user.role, "yayaLifeModerateAct")) throw new ApiError(403, "Only moderators can create community spaces.");
    const s = await db.CommunitySpace.create({
      name: data.name,
      slug: uniqueSlug(data.name),
      description: data.description,
      category: data.category,
      rules: data.rules,
      createdBy: user.id,
    });
    await audit(user, "yaya_life.space_create", s.name, { entity: "community_space", entityId: String(s._id) }, req);
    return { ok: true, id: String(s._id) };
  }

  if (data.action === "create_post") {
    const sid = requireObjectId(data.spaceId, "space");
    if (!(await db.CommunitySpace.exists({ _id: sid, status: "active" }))) throw new ApiError(404, "Community space not found.");
    const isMod = can(user.role, "yayaLifeModerateAct");
    const p = await db.CommunityPost.create({
      spaceId: sid,
      authorId: user.id,
      title: data.title,
      body: data.body,
      resourceUrl: safeUrl(data.resourceUrl),
      isAnnouncement: isMod && data.isAnnouncement,
      status: "published",
    });
    await audit(user, "yaya_life.post_create", p.title, { entity: "community_post", entityId: String(p._id) }, req);
    return { ok: true, id: String(p._id) };
  }

  if (data.action === "comment") {
    const pid = requireObjectId(data.postId, "post");
    const post = await db.CommunityPost.findOne({ _id: pid, status: "published" });
    if (!post) throw new ApiError(404, "Post not found.");
    await db.CommunityComment.create({ postId: pid, authorId: user.id, body: data.body, status: "published" });
    await db.CommunityPost.updateOne({ _id: pid }, { $inc: { commentCount: 1 } });
    return { ok: true };
  }

  const pid = requireObjectId(data.postId, "post");
  const post = await db.CommunityPost.findOne({ _id: pid, status: "published" });
  if (!post) throw new ApiError(404, "Post not found.");
  const has = (post.reactionUserIds || []).some((id: any) => String(id) === user.id);
  if (has) await db.CommunityPost.updateOne({ _id: pid }, { $pull: { reactionUserIds: user.id } });
  else await db.CommunityPost.updateOne({ _id: pid }, { $addToSet: { reactionUserIds: user.id } });
  return { ok: true, reacted: !has };
});
