import User from "../models/admin/User.js";
import Event from "../models/organizer/Event.js";
import { Team, Invitation, Notice } from "../models/participant/teams.js";
import { HttpError } from "../middleware/errors.js";
import { eventState } from "../utils/state.js";
import { getFestival, readSnapshot, withFestivalTransaction } from "./festivalWrites.js";
import { expire } from "./entryTransitions.js";
export { expireAtClose, setTeamStatus } from "./entryTransitions.js";

function check(condition, status, message) {
  if (!condition) throw new HttpError(status, message);
}

function id(value) {
  check(typeof value === "string" && /^[a-f0-9]{24}$/i.test(value), 400, "Invalid record ID.");
  return value;
}

function field(value) {
  check(typeof value === "string" && value.trim(), 400, "Complete all required fields.");
  return value.trim();
}

async function available(event, participant, session) {
  check(!await Team.exists({ event, members: participant }).session(session),
    409, "Already on a team in this competition.");
}

export function changeTeam(actor, action, key, body = {}) {
  return withFestivalTransaction(async ({ clockMinute: minute }, session) => {
    let invitation;
    if (["accept", "decline", "revoke"].includes(action)) {
      invitation = await Invitation.findById(id(key)).session(session);
      check(invitation, 404, "Invitation not found.");
      if (action !== "revoke") check(invitation.recipient.equals(actor), 403, "Recipient only.");
      check(invitation.outcome === "Pending", 409, "Invitation is no longer pending.");
    }
    const creating = action === "create";
    const team = creating ? null : await Team.findById(invitation?.team ?? id(key)).session(session);
    check(creating || team, 404, "Team not found.");
    const event = await Event.findOne(creating ? { code: field(body?.code) } : { _id: team.event }).session(session);
    check(event?.format === "Competition" && eventState(event, minute) === "Open",
      409, "Choose a published competition open for registration.");
    const context = { event: event._id, code: event.code };
    if (creating) {
      await available(event._id, actor, session);
      const created = new Team({ ...context, name: field(body?.name), captain: actor, members: [actor] });
      await created.save({ session });
      await expire({ event: event._id, recipient: actor }, minute, session);
      return created;
    }

    check(team.status === "Unregistered", 409, "The roster is locked.");
    if (action === "leave") {
      check(team.members.includes(actor), 403, "Members only.");
      check(!team.captain.equals(actor), 409, "Transfer captaincy before leaving.");
      team.members.pull(actor);
      return team.save({ session });
    }
    if (!["accept", "decline"].includes(action)) check(team.captain.equals(actor), 403, "Captain only.");
    if (action === "transfer") {
      const member = id(body?.member);
      check(team.members.includes(member) && !team.captain.equals(member), 409, "Choose another accepted member.");
      team.captain = member;
      return team.save({ session });
    }

    const details = { ...context, team: team._id, teamName: team.name, minute };
    let recipient = team.captain;
    if (action === "invite") {
      const user = await User.findOne({ email: field(body?.email).toLowerCase(), role: "Participant" }).session(session);
      check(user, 404, "Registered participant not found.");
      recipient = user._id;
      await available(event._id, recipient, session);
      check(!await Invitation.exists({ team: team._id, recipient, outcome: "Pending" }).session(session),
        409, "Invitation already pending.");
      invitation = new Invitation({ ...details, sender: actor, recipient });
    } else {
      if (action === "accept") {
        check(team.members.length < 5, 409, "Team already has five members.");
        await available(event._id, actor, session);
        team.members.push(actor);
        await team.save({ session });
      }
      if (action === "revoke") recipient = invitation.recipient;
      invitation.outcome = { accept: "Accepted", decline: "Declined", revoke: "Revoked" }[action];
      invitation.resolvedMinute = minute;
    }
    await invitation.save({ session });
    if (action === "accept") await expire({ event: event._id, recipient: actor }, minute, session);
    await new Notice({ ...details, recipient, invitation: invitation._id,
      action: action === "invite" ? "Invited" : invitation.outcome }).save({ session });
    return invitation;
  });
}

export function overview(actor) {
  return readSnapshot(async (session) => {
    const festival = await getFestival(session);
    const open = festival ? await Event.find({ format: "Competition", published: true, cancellation: { $exists: false },
      openingMinute: { $lte: festival.clockMinute }, closingMinute: { $gt: festival.clockMinute },
    }).select("code title").session(session) : [];
    const teams = await Team.find({ members: actor }).populate("members", "name").session(session).lean();
    const pending = await Invitation.find({ team: { $in: teams.map(t => t._id) }, outcome: "Pending" })
      .populate("recipient", "name").session(session).lean();
    for (const team of teams) team.pending = pending.filter(i => i.team.equals(team._id));
    const history = await Invitation.find({ $or: [{ sender: actor }, { recipient: actor }] })
      .sort({ _id: -1 }).populate("sender recipient", "name email").session(session);
    const notices = await Notice.find({ recipient: actor }).sort({ _id: -1 }).session(session);
    return { actor, open, teams, sent: history.filter(i => i.sender._id.equals(actor)),
      received: history.filter(i => i.recipient._id.equals(actor)), notices,
      unread: notices.filter(n => !n.read).length };
  });
}

export async function markRead(actor, key) {
  const notice = await Notice.findOneAndUpdate({ _id: id(key), recipient: actor }, { read: true }, { returnDocument: "after" });
  check(notice, 404, "Notice not found.");
  return notice;
}
