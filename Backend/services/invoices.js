import Entry from "../models/participant/Entry.js";
import Event from "../models/organizer/Event.js";
import { Notice } from "../models/participant/teams.js";
import { readSnapshot, withFestivalTransaction } from "./festivalWrites.js";

export function invoiceAt(event, confirmedMinute) {
  const { fee, openingMinute, closingMinute } = event ?? {};
  if (![fee, openingMinute, closingMinute, confirmedMinute].every(Number.isSafeInteger) ||
      fee < 0 || confirmedMinute < openingMinute || confirmedMinute >= closingMinute) {
    return null;
  }
  const discountPercent = 2 * (confirmedMinute - openingMinute) < closingMinute - openingMinute ? 15 : 0;
  const charge = Math.floor((fee * (100 - discountPercent) + 50) / 100);
  return { originalFee: fee, confirmedMinute, openingMinute, closingMinute,
    discountPercent, charge, settled: charge === 0 };
}

// A confirmed historical entry (including a subsequently withdrawn confirmation)
// is identifiable without substituting a submission time or the current clock.
export function backfillInvoices({ apply = false } = {}) {
  async function scan(session) {
    const historicalConfirmations = await Notice.distinct("entry", { action: { $in: ["Confirmed", "Promoted"] } }).session(session);
    const entries = await Entry.find({
      $or: [{ status: "Confirmed" }, { confirmedMinute: { $exists: true } }, { _id: { $in: historicalConfirmations } }],
    }).session(session);
    const events = await Event.find({ _id: { $in: entries.map(entry => entry.event) } }).session(session);
    const byId = new Map(events.map(event => [String(event._id), event]));
    const report = { existing: 0, eligible: 0, created: 0, incomplete: [] };
    for (const entry of entries) {
      if (entry.invoice) {
        report.existing++;
        continue;
      }
      const event = byId.get(String(entry.event));
      const invoice = invoiceAt(event, entry.confirmedMinute);
      if (!event?.published || !invoice) {
        report.incomplete.push({ entryId: String(entry._id), event: entry.code,
          reason: !Number.isSafeInteger(entry.confirmedMinute)
            ? "Original confirmation minute missing or invalid."
            : "Authoritative published event, fee or window missing or inconsistent." });
        continue;
      }
      report.eligible++;
      if (apply) {
        const result = await Entry.updateOne({ _id: entry._id, invoice: null }, { $set: { invoice } }, { session, runValidators: true });
        report.created += result.modifiedCount;
      }
    }
    return report;
  }
  return apply ? withFestivalTransaction((_festival, session) => scan(session)) : readSnapshot(scan);
}
