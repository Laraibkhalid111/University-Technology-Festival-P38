import Entry, { ACTIVE } from "../models/participant/Entry.js";
import { Team } from "../models/participant/teams.js";
import Event from "../models/organizer/Event.js";
import Venue from "../models/admin/Venue.js";
import { HttpError } from "../middleware/errors.js";
import { eventState } from "../utils/state.js";
import { getFestival, readSnapshot, withFestivalTransaction } from "./festivalWrites.js";
import { transition } from "./entryTransitions.js";
import { allocationView, conflicts, rejectConflicts } from "./commitments.js";
import { once } from "./operations.js";
import { closeEntryBalance } from "./finance.js";

const LIMIT = 4;
const priority = ["A", "C", "B"];
function ordered(a, b) {
  return priority.indexOf(a.division) - priority.indexOf(b.division) || a.sequence - b.sequence;
}

function requireOpen(event, minute) {
  if (!event || eventState(event, minute) !== "Open") throw new HttpError(409, "Registration is not open.");
}

// Count closed confirmations too. A team consumes one place but one allowance per member.
async function balances(session) {
  const usage = new Map();
  const occupied = new Map();
  function count(entry) {
    const increment = (map, key) => map.set(String(key), (map.get(String(key)) ?? 0) + 1);
    increment(occupied, entry.code);
    for (const member of entry.members) increment(usage, member._id);
  }
  for (const entry of await Entry.find({ status: "Confirmed" }).select("code members").session(session)) count(entry);
  const remaining = id => LIMIT - (usage.get(String(id)) ?? 0);
  return {
    count, remaining,
    blockers: entry => entry.members.filter(member => remaining(member._id) <= 0),
    occupancy: event => occupied.get(event.code) ?? 0,
  };
}

// Promotions can only reduce eligibility. After a claim is blocked it cannot become
// eligible later in this pass, so one ordered traversal reaches a fixed point.
export async function settle(minute, session) {
  const state = await balances(session);
  const queues = new Map();
  for (const claim of await Entry.find({ status: "Waiting" }).session(session)) {
    if (!queues.has(claim.code)) queues.set(claim.code, []);
    queues.get(claim.code).push(claim);
  }
  if (!queues.size) return state;
  const events = await Event.find({ code: { $in: [...queues.keys()] }, published: true, cancellation: { $exists: false },
    openingMinute: { $lte: minute }, closingMinute: { $gt: minute } })
    .sort({ capacity: -1, code: 1 }).collation({ locale: "simple" }).session(session);
  for (const event of events) {
    if (state.occupancy(event) >= event.capacity) continue;
    const waiting = queues.get(event.code);
    for (const entry of waiting.sort(ordered)) {
      if (state.occupancy(event) >= event.capacity) break;
      if (state.blockers(entry).length) continue;
      if (event.format === "Competition") {
        const team = await Team.findOne({ _id: entry.team, event: event._id, captain: entry.captain, status: "Waiting" }).session(session);
        if (!team || team.members.length !== entry.members.length ||
            !entry.members.every(member => team.members.includes(member))) continue;
      }
      if ((await conflicts(event, event.allocation, entry.members, [], session)).length) continue;
      await transition(entry, "Confirmed", minute, session, event);
      state.count(entry);
    }
  }
  return state;
}

export function submit(user, code, teamId, key) {
  return withFestivalTransaction(({ clockMinute, revision }, session) => {
    const receipt = { key, actor: user._id, operation: "submit entry", input: { code, teamId } };
    return once(receipt, session, () => submitEntry(user, code, teamId, clockMinute, revision, session));
  });
}

async function submitEntry(user, code, teamId, clockMinute, revision, session) {
  const event = await Event.findOne({ code, published: true }).session(session);
  requireOpen(event, clockMinute);
  let team;
  if (event.format === "Competition") {
    if (!validId(teamId)) throw new HttpError(400, "Choose a team.");
    team = await Team.findOne({ _id: teamId, event: event._id, captain: user._id }).session(session);
    if (!team) throw new HttpError(403, "Only this competition's team captain may enter.");
    if (team.status !== "Unregistered" || team.members.length < 3 || team.members.length > 5 ||
        !team.members.includes(user._id) || new Set(team.members.map(String)).size !== team.members.length) {
      throw new HttpError(409, "An unlocked team of 3 to 5 accepted members is required.");
    }
  } else if (teamId !== undefined) throw new HttpError(400, "Enter workshops individually.");

  const members = team?.members ?? [user._id];
  if (await Entry.exists({ event: event._id, members: { $in: members }, status: { $in: ACTIVE } }).session(session)) {
    throw new HttpError(409, "An entrant already has an active entry for this event.");
  }
  const state = await settle(clockMinute, session);
  const vacant = state.occupancy(event) < event.capacity;
  const entry = new Entry({
    event: event._id, code, members, team: team?._id, teamName: team?.name, captain: team?.captain,
    division: user.division, submittedMinute: clockMinute, sequence: revision,
  });
  if (vacant && state.blockers(entry).length) throw new HttpError(409, "An entrant already holds four confirmations.");
  if (vacant) rejectConflicts(await conflicts(event, event.allocation, members, [], session));
  await transition(entry, vacant ? "Confirmed" : "Waiting", clockMinute, session, event);
  return entry;
}

const validId = value => typeof value === "string" && /^[a-f0-9]{24}$/i.test(value);

export function withdraw(user, entryId, reason, key) {
  return withFestivalTransaction(({ clockMinute }, session) => {
    const receipt = { key, actor: user._id, operation: "withdraw entry", input: { entryId, reason } };
    return once(receipt, session, () => withdrawEntry(user, entryId, reason, clockMinute, session));
  });
}

async function withdrawEntry(user, entryId, reason, clockMinute, session) {
  if (!validId(entryId)) throw new HttpError(400, "Invalid entry ID.");
  const entry = await Entry.findById(entryId).session(session);
  if (!entry) throw new HttpError(404, "Entry not found.");
  const event = await Event.findById(entry.event).session(session);
  if (user.role === "Organizer") {
    if (!event?.ownerId.equals(user._id)) throw new HttpError(403, "Not your event.");
    if (typeof reason !== "string" || !reason.trim()) throw new HttpError(400, "Give a withdrawal reason.");
    entry.reason = reason.trim();
  } else if (!(entry.captain ?? entry.members[0]).equals(user._id)) {
    throw new HttpError(403, "Only the recorded entrant or captain may withdraw.");
  }
  requireOpen(event, clockMinute);
  if (!ACTIVE.includes(entry.status)) throw new HttpError(409, "Entry is not active.");
  await closeEntryBalance(entry, event, clockMinute, session, user.role === "Organizer" ? "organizer withdrawal" : "voluntary withdrawal");
  await transition(entry, "Withdrawn", clockMinute, session);
  await settle(clockMinute, session);
  return entry;
}

function totals(event, state, queueSize) {
  const occupancy = state.occupancy(event);
  return { code: event.code, capacity: event.capacity, occupancy, vacancies: event.capacity - occupancy, queueSize };
}

export function registrations(actor) {
  return readSnapshot(async session => {
    const festival = await getFestival(session);
    const state = await balances(session);
    const history = await Entry.find({ members: actor }).sort({ sequence: -1 }).populate("members", "name").session(session);
    const counts = await Entry.aggregate([{ $match: { status: "Waiting" } },
      { $group: { _id: "$code", size: { $sum: 1 } } }]).session(session);
    const queues = new Map(counts.map(c => [c._id, c.size]));
    const events = await Event.find({ published: true }).sort({ code: 1 }).session(session);
    const teams = await Team.find({ members: actor }).select("code captain name members status").session(session);
    const venueIds = events.flatMap(event => event.allocation ? [event.allocation.venue] : []);
    const venues = await Venue.find({ _id: { $in: venueIds } }).session(session);
    const commitments = new Map(events.map(event => [event.code, allocationView(event.allocation,
      event.allocation && venues.find(venue => venue._id.equals(event.allocation.venue)))]));
    const confirmations = history.filter(entry => entry.status === "Confirmed");
    const scheduled = confirmations.filter(entry => commitments.get(entry.code))
      .map(entry => ({ ...entry.toObject(), allocation: commitments.get(entry.code) }))
      .sort((a, b) => a.allocation.day.localeCompare(b.allocation.day) ||
        a.allocation.start.localeCompare(b.allocation.start) || a.code.localeCompare(b.code));
    return {
      actor, history, confirmations, scheduled,
      waiting: history.filter(entry => entry.status === "Waiting"),
      unscheduled: confirmations.filter(entry => !commitments.get(entry.code)),
      remainingAllowance: state.remaining(actor),
      events: events.map(event => ({
        ...totals(event, state, queues.get(event.code) ?? 0),
        title: event.title, format: event.format, team: teams.find(t => t.code === event.code),
        state: eventState(event, festival.clockMinute),
        status: history.find(e => e.code === event.code)?.status ?? "Unregistered",
      })),
    };
  });
}

export function inspect(ownerId, code) {
  return readSnapshot(async session => {
    const event = await Event.findOne({ code, ownerId }).session(session);
    if (!event) throw new HttpError(404, "Event not found among your events.");
    const state = await balances(session);
    const entries = await Entry.find({ event: event._id }).populate("members", "name").session(session);
    const claims = entries.filter(e => e.status === "Waiting").sort(ordered)
      .map(e => ({ ...e.toObject(), blockers: state.blockers(e) }));
    const festival = await getFestival(session);
    return { ...totals(event, state, claims.length), title: event.title, format: event.format,
      state: eventState(event, festival.clockMinute),
      entries: entries.map(entry => {
        const { invoice, balanceVoided, refundEntitlement, ...view } = entry.toObject();
        return view;
      }), claims };
  });
}
