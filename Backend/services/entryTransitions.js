import Event from "../models/organizer/Event.js";
import Entry, { ACTIVE } from "../models/participant/Entry.js";
import { Team, Invitation, Notice } from "../models/participant/teams.js";
import { invoiceAt } from "./invoices.js";

// Phase 2.2 calls these in its existing festival transaction, never in a second commit.
export async function expire(filter, minute, session) {
  await Invitation.updateMany({ ...filter, outcome: "Pending" },
    { outcome: "Expired", resolvedMinute: minute }, { session });
}

export function expireAtClose(event, minute, session) {
  return expire({ event }, minute, session);
}

export async function setTeamStatus(teamId, status, minute, session) {
  const team = await Team.findById(teamId).session(session).orFail();
  team.status = status;
  await team.save({ session });
  if (status !== "Unregistered") await expire({ team: teamId }, minute, session);
}

// Caller holds the festival revision. Entry, roster, invitations and notices commit together.
export async function transition(entry, status, minute, session, event, { notify = true } = {}) {
  const promoted = entry.status === "Waiting" && status === "Confirmed";
  entry.status = status;
  if (status === "Confirmed") {
    const invoice = invoiceAt(event, minute);
    if (!invoice) throw new Error("Cannot issue an invoice without a valid fee, window and confirmation minute.");
    entry.confirmedMinute = minute;
    entry.invoice = invoice;
  }
  await entry.save({ session });
  if (entry.team) {
    await setTeamStatus(entry.team, ACTIVE.includes(status) ? status : "Unregistered", minute, session);
  }
  if (notify) await Notice.insertMany(entry.members.map(recipient => ({
    recipient, entry: entry._id, event: entry.event, code: entry.code, minute,
    team: entry.team, teamName: entry.teamName, reason: entry.reason,
    action: promoted ? "Promoted" : status,
  })), { session, ordered: true });
}

export async function processClosings(from, to, session) {
  const events = await Event.find({ published: true, cancellation: { $exists: false }, closingMinute: { $gt: from, $lte: to } })
    .sort({ closingMinute: 1, code: 1 }).session(session);
  for (const event of events) {
    await expireAtClose(event._id, event.closingMinute, session);
    const waiting = await Entry.find({ event: event._id, status: "Waiting" }).session(session);
    for (const entry of waiting) await transition(entry, "Expired", event.closingMinute, session);
  }
}
