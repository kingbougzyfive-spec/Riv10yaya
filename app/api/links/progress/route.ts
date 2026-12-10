import mongoose from "mongoose";
import { handle } from "@/lib/api";
import { ApiError, requireApiUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { allowedParishes } from "@/lib/fill-links";
import { parishStatuses } from "@/lib/link-progress";
import { PERMS } from "@/lib/rbac";
import { isProvincial } from "@/lib/scope";

export const dynamic = "force-dynamic";

/** For a link that covers several parishes: which of them have submitted and which are still waiting (so the maker knows who to chase). */
export const GET = handle(async (req) => {
  const user = await requireApiUser(PERMS.fillLinks);
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, "Link not found.");
  const { FillLink, Parish, Area, Zone } = await getDb();
  const link: any = await FillLink.findById(id).lean();
  if (!link || (String(link.createdBy) !== user.id && !isProvincial(user))) throw new ApiError(404, "Link not found.");
  const ids = allowedParishes(link);
  const [parishes, areas, zones, st] = await Promise.all([
    Parish.find({ _id: { $in: ids } }, { name: 1, zone: 1, area: 1 }).lean<any[]>(),
    Area.find({}, { name: 1 }).lean<any[]>(), Zone.find({}, { name: 1 }).lean<any[]>(), parishStatuses(link),
  ]);
  const an = new Map(areas.map((a) => [String(a._id), a.name])), zn = new Map(zones.map((z) => [String(z._id), z.name]));
  const rows = parishes.map((p) => ({ id: String(p._id), name: p.name, area: p.area ? an.get(String(p.area)) ?? "" : "", zone: zn.get(String(p.zone)) ?? "", ...st.get(String(p._id))! }))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  return { purpose: link.purpose, rows };
});
