import Event from "../models/organizer/Event.js";
import Venue from "../models/admin/Venue.js";
import Evaluation from "../models/organizer/Evaluation.js";
import Publication from "../models/organizer/Publication.js";
import { HttpError } from "../middleware/errors.js";
import { readBody } from "../utils/validation.js";
import { readSnapshot, withFestivalTransaction } from "./festivalWrites.js";
import { eligibility } from "./attendance.js";
import { allocationView } from "./commitments.js";
import { once } from "./operations.js";
import { CRITERIA, validScore } from "./scoring.js";

export function competitionFilter() {
  return { format: "Competition", published: true, cancellation: { $exists: false } };
}

export function eligibleRoster(event) {
  if (event.attendance?.finalizedMinute == null) return [];
  return event.attendance.roster.filter(row => eligibility(event.attendance, row.entry)?.qualified);
}

function evaluationView(e) {
  return { judge: e.judge, version: e.version, minute: e.minute, scores: e.scores };
}

async function judgeEventView(event, actor, session) {
  const venue = event.allocation && await Venue.findById(event.allocation.venue).session(session);
  const evaluations = await Evaluation.find({ event: event.id, judge: actor._id }).sort({ version: -1 }).session(session);
  const published = Boolean(await Publication.exists({ event: event.id }).session(session));
  return { code: event.code, title: event.title, allocation: allocationView(event.allocation, venue),
    attendanceFinal: event.attendance?.finalizedMinute != null, published,
    judgesLocked: event.judgesLockedMinute != null,
    teams: eligibleRoster(event).map(row => {
      const records = evaluations.filter(e => e.entry.equals(row.entry));
      return { entry: row.entry, teamName: row.teamName,
        draft: records.find(e => e.version === 0)?.scores ?? null,
        submissions: records.filter(e => e.version > 0).map(evaluationView) };
    }) };
}

export function judgeCompetitions(actor) {
  return readSnapshot(async session => {
    const events = await Event.find({ format: "Competition", cancellation: { $exists: false }, judgeIds: actor._id }).sort({ code: 1 }).session(session);
    const items = [];
    for (const event of events) items.push(await judgeEventView(event, actor, session));
    return { items };
  });
}

export function writeEvaluation(actor, code, entry, raw, submit, key) {
  if (!/^[a-f0-9]{24}$/i.test(entry)) throw new HttpError(400, "Invalid entry ID.");
  const body = readBody(raw, CRITERIA);
  const scores = {};
  for (const criterion of CRITERIA) {
    if (!submit && body[criterion] === undefined) continue;
    if (!validScore(body[criterion])) throw new HttpError(400, "Each provided score must be a whole number from 0 through 100; submissions require all three.");
    scores[criterion] = body[criterion];
  }
  return withFestivalTransaction(async ({ clockMinute }, session) => {
    const event = await Event.findOne({ format: "Competition", cancellation: { $exists: false }, code, judgeIds: actor._id }).session(session);
    if (!event) throw new HttpError(404, "Assigned competition not found.");
    return once({ key, actor: actor._id, operation: submit ? "submit evaluation" : "save evaluation draft",
      input: { code, entry, scores } }, session, async () => {
      if (event.attendance?.finalizedMinute == null) throw new HttpError(409, "Attendance must be final before evaluating.");
      if (!eligibleRoster(event).some(row => row.entry.equals(entry))) throw new HttpError(404, "Qualified team not found.");
      if (await Publication.exists({ event: event._id }).session(session)) throw new HttpError(409, "Published evaluations are locked.");
      const identity = { event: event._id, entry, judge: actor._id };
      if (!submit) {
        const draft = await Evaluation.findOneAndUpdate({ ...identity, version: 0 },
          { $set: { scores, minute: clockMinute } }, { upsert: true, returnDocument: "after", runValidators: true, session });
        return evaluationView(draft);
      }
      const latest = await Evaluation.findOne({ ...identity, version: { $gt: 0 } }).sort({ version: -1 }).session(session);
      const [evaluation] = await Evaluation.create([{ ...identity, scores, minute: clockMinute,
        version: (latest?.version ?? 0) + 1 }], { session });
      await Evaluation.deleteOne({ ...identity, version: 0 }, { session });
      if (event.judgesLockedMinute == null) {
        event.judgesLockedMinute = clockMinute;
        await event.save({ session });
      }
      return evaluationView(evaluation);
    });
  });
}
