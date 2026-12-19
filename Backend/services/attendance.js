import Event from "../models/organizer/Event.js";
import Entry from "../models/participant/Entry.js";
import User from "../models/admin/User.js";
import { HttpError } from "../middleware/errors.js";
import { getFestival, readSnapshot, withFestivalTransaction } from "./festivalWrites.js";
import { once } from "./operations.js";
import { isRecordId, settledEntries } from "./finance.js";
import { eventState } from "../utils/state.js";

async function ownedEvent(actor, code, session) {
  const event = await Event.findOne({ ownerId: actor._id, code }).session(session);
  if (!event) throw new HttpError(404, "Event not found among your events.");
  return event;
}

export function eligibility(attendance, entryId) {
  if (attendance?.finalizedMinute == null) return null;
  const roster = attendance.roster.find(record => record.entry.equals(entryId));
  if (!roster?.captain) return null;
  const required = Math.ceil(roster.members.length * 0.75);
  const present = roster.members.filter(member => member.decision === "Present");
  const reasons = [];
  if (!present.some(member => member.user.equals(roster.captain))) reasons.push("The recorded captain was absent.");
  if (present.length < required) reasons.push("Only " + present.length + " of the required " + required + " roster members were present.");
  return { qualified: !reasons.length, reasons, required, present: present.length };
}

async function attendanceView(event, minute, session) {
  const attendance = event.attendance;
  const base = { code: event.code, title: event.title, format: event.format, state: eventState(event, minute),
    canOpen: Boolean(!attendance && event.allocation && eventState(event, minute) === "Closed") };
  if (!attendance) return { ...base, attendance: null };
  const entries = await Entry.find({ _id: { $in: attendance.roster.map(record => record.entry) } }).session(session);
  const settled = await settledEntries(entries, session);
  const users = await User.find({ _id: { $in: attendance.roster.flatMap(r => r.members.map(m => m.user)) } })
    .select("name").session(session);
  const names = new Map(users.map(user => [user.id, user.name]));
  return { ...base, attendance: {
    openedMinute: attendance.openedMinute, finalizedMinute: attendance.finalizedMinute,
    roster: attendance.roster.map(record => ({
      entryId: String(record.entry), teamName: record.teamName, captain: record.captain,
      settled: settled.has(String(record.entry)), eligibility: eligibility(attendance, record.entry),
      members: record.members.map(member => ({
        user: String(member.user), name: names.get(String(member.user)), decision: member.decision,
      })),
    })),
  } };
}

export function getAttendance(actor, code) {
  return readSnapshot(async session => {
    const event = await ownedEvent(actor, code, session);
    const festival = await getFestival(session);
    return attendanceView(event, festival.clockMinute, session);
  });
}

export function changeAttendance(actor, code, action, body, key) {
  const { member, decision } = body;
  if (action === "record" && (!isRecordId(member) || !["Present", "Absent"].includes(decision))) {
    throw new HttpError(400, "Choose a roster member and a Present or Absent decision.");
  }
  return withFestivalTransaction(({ clockMinute }, session) =>
    once({ key, actor: actor._id, operation: "attendance " + action, input: { code, member, decision } }, session, async () => {
      const event = await ownedEvent(actor, code, session);
      if (action === "open") {
        if (event.attendance || !event.allocation || eventState(event, clockMinute) !== "Closed") {
          throw new HttpError(409, "Attendance can open once for a scheduled event after registration closes.");
        }
        const entries = await Entry.find({ event: event._id, status: "Confirmed" }).sort({ sequence: 1 }).session(session);
        event.attendance = { openedMinute: clockMinute, roster: entries.map(entry => ({
          entry: entry._id, captain: entry.captain, teamName: entry.teamName,
          members: entry.members.map(user => ({ user })),
        })) };
      } else {
        const attendance = event.attendance;
        if (!attendance || attendance.finalizedMinute != null) throw new HttpError(409, "Attendance is not editable.");
        if (action === "finalize") {
          if (attendance.roster.some(row => row.members.some(person => !person.decision))) {
            throw new HttpError(409, "Record every roster member before finalizing.");
          }
          attendance.finalizedMinute = clockMinute;
        } else {
          const row = attendance.roster.find(record => record.members.some(person => person.user.equals(member)));
          if (!row) throw new HttpError(404, "Member not found in the fixed roster.");
          if (decision === "Present") {
            const entry = await Entry.findById(row.entry).session(session).orFail();
            if (!(await settledEntries([entry], session)).has(entry.id)) {
              throw new HttpError(409, "Only a member of a fully settled entry may be marked present.");
            }
          }
          row.members.find(person => person.user.equals(member)).decision = decision;
        }
      }
      await event.save({ session });
      return attendanceView(event, clockMinute, session);
    }));
}
