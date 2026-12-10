import { getDb } from "./db";
import { allowedParishes } from "./fill-links";

export type ParishStatus = { remittance: boolean; report: boolean; record: boolean };

/** Which of a link's parishes have already submitted (read from the real records, so it is always true, whoever filled them in and however). */
export async function parishStatuses(link: any): Promise<Map<string, ParishStatus>> {
  const ids = allowedParishes(link);
  const out = new Map<string, ParishStatus>(ids.map((id) => [id, { remittance: false, report: false, record: false }]));
  if (!ids.length) return out;
  const { Remittance, Report, EventRecord } = await getDb();
  if (link.purpose === "monthly") {
    const [rem, rep] = await Promise.all([
      Remittance.find({ kind: "yst", parish: { $in: ids }, month: link.month, year: link.year }, { parish: 1 }).lean<any[]>(),
      Report.find({ type: "parish", parish: { $in: ids }, month: link.month, year: link.year, status: { $ne: "draft" } }, { parish: 1 }).lean<any[]>(),
    ]);
    for (const r of rem) out.get(String(r.parish))!.remittance = true;
    for (const r of rep) out.get(String(r.parish))!.report = true;
  } else if (link.eventForm) {
    const rec = await EventRecord.find({ form: link.eventForm, unitKey: { $in: ids.map((i) => `parish:${i}`) } }, { unitKey: 1 }).lean<any[]>();
    for (const r of rec) out.get(String(r.unitKey).slice(7))!.record = true;
  }
  return out;
}
