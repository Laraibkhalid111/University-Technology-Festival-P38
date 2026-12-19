import Event from "../models/organizer/Event.js";
import Entry from "../models/participant/Entry.js";
import Evaluation from "../models/organizer/Evaluation.js";
import Publication from "../models/organizer/Publication.js";
import Appeal from "../models/organizer/Appeal.js";
import { Notice } from "../models/participant/teams.js";
import { HttpError } from "../middleware/errors.js";
import { readBody } from "../utils/validation.js";
import { getFestival, readSnapshot, withFestivalTransaction } from "./festivalWrites.js";
import { isRecordId } from "./finance.js";
import { eligibility } from "./attendance.js";
import { eligibleRoster, competitionFilter } from "./judging.js";
import { once } from "./operations.js";
import { recordAudit } from "./audit.js";
import { CRITERIA, displayAverages, rankTeams, validScore } from "./scoring.js";

const APPEAL_MINUTES = 18 * 60;

async function competition(code, session, owner) {
  const event = await Event.findOne({ ...competitionFilter(), code, ...(owner && { ownerId: owner }) }).session(session);
  if (!event) throw new HttpError(404, "Competition not found.");
  return event;
}

function latestPublication(event, session) {
  return Publication.findOne({ event }).sort({ version: -1 }).session(session);
}

function publicRows(publication) {
  return publication.rows.map(({ teamName, rank, score }) => ({ teamName, rank, score }));
}

async function readiness(event, session) {
  const roster = eligibleRoster(event);
  const evaluations = await Evaluation.find({ event: event._id, judge: { $in: event.judgeIds }, version: { $gt: 0 } })
    .sort({ version: -1 }).session(session);
  const latest = new Map();
  for (const record of evaluations) {
    const key = String(record.entry) + ":" + String(record.judge);
    if (!latest.has(key)) latest.set(key, record.scores);
  }
  const teams = roster.map(row => ({
    entry: row.entry, teamName: row.teamName,
    scores: event.judgeIds.map(judge => latest.get(String(row.entry) + ":" + String(judge))).filter(scores => scores && CRITERIA.every(criterion => validScore(scores[criterion]))),
  }));
  const distinctJudges = new Set(event.judgeIds.map(String)).size === 3 && event.judgeIds.length === 3;
  const complete = distinctJudges ? teams.filter(team => team.scores.length === 3).length : 0;
  const published = await latestPublication(event._id, session);
  return { teams, eligibleTeams: teams.length, completeTeams: complete,
    attendanceFinal: event.attendance?.finalizedMinute != null, currentVersion: published?.version ?? null,
    canPublish: !published && teams.length > 0 && complete === teams.length };
}

export function organizerResults(actor, code) {
  return readSnapshot(async session => {
    const event = await competition(code, session, actor._id);
    const { teams, ...status } = await readiness(event, session);
    return { code, title: event.title, ...status };
  });
}

async function notify(event, recipients, source, action, minute, session) {
  if (!recipients.size) return;
  await Notice.insertMany([...recipients].map(recipient => ({
    recipient, event: event._id, code: event.code, action, minute, ...source,
  })), { session });
}

export function publishResults(actor, code, key) {
  return withFestivalTransaction(({ clockMinute }, session) =>
    once({ key, actor: actor._id, operation: "publish results", input: { code } }, session, async () => {
      const event = await competition(code, session, actor._id);
      const status = await readiness(event, session);
      if (!status.canPublish) throw new HttpError(409, "Publication requires at least one qualified team, all three assigned submissions per team, and no previous publication.");
      const entries = await Entry.find({ event: event._id, _id: { $in: status.teams.map(row => row.entry) } })
        .select("sequence").session(session);
      const sequences = new Map(entries.map(entry => [entry.id, entry.sequence]));
      const missing = status.teams.filter(row => !Number.isSafeInteger(sequences.get(String(row.entry))))
        .map(row => String(row.entry));
      if (missing.length) {
        throw new HttpError(409, "Original entry submission order is missing.", undefined,
          { code: "MISSING_SUBMISSION_ORDER", entries: missing });
      }
      const ranked = rankTeams(status.teams.map(team => ({
        entry: team.entry, teamName: team.teamName, sequence: sequences.get(String(team.entry)),
        sums: Object.fromEntries(CRITERIA.map(criterion => [
          criterion, team.scores.reduce((sum, scores) => sum + scores[criterion], 0),
        ])),
      })));
      const [publication] = await Publication.create([{ event: event._id, version: 1, minute: clockMinute, rows: ranked }], { session });
      const recipients = new Set(eligibleRoster(event).flatMap(row => row.members.map(member => String(member.user))));
      await notify(event, recipients, { publication: publication._id }, "Results published", clockMinute, session);
      return { code, version: publication.version, minute: publication.minute, rows: publicRows(publication) };
    }));
}

export function listResults() {
  return readSnapshot(async session => {
    const published = await Publication.distinct("event").session(session);
    const items = await Event.find({ ...competitionFilter(), _id: { $in: published } }).select("code title -_id")
      .sort({ code: 1 }).session(session).lean();
    return { items };
  });
}

export function publicResults(code, version) {
  if (version !== undefined && (!/^[1-9][0-9]*$/.test(version) || !Number.isSafeInteger(Number(version)))) {
    throw new HttpError(400, "Invalid publication version.");
  }
  return readSnapshot(async session => {
    const event = await competition(code, session);
    const versions = await Publication.find({ event: event._id }).select("version minute -_id").sort({ version: -1 }).session(session);
    const selected = version === undefined ? versions[0]?.version : Number(version);
    const publication = selected && await Publication.findOne({ event: event._id, version: selected }).session(session);
    if (!publication) throw new HttpError(404, "Published ranking not found.");
    return { code, title: event.title, version: publication.version, minute: publication.minute,
      versions, rows: publicRows(publication) };
  });
}

async function memberEntry(actor, id, session) {
  if (!isRecordId(id)) throw new HttpError(400, "Invalid entry ID.");
  const entry = await Entry.findOne({ _id: id, members: actor._id }).session(session);
  if (!entry) throw new HttpError(404, "Entry not found.");
  const event = await Event.findOne({ _id: entry.event, format: "Competition" }).session(session);
  if (!event) throw new HttpError(404, "Competition entry not found.");
  return { entry, event };
}

async function firstAndCurrent(event, session) {
  const first = await Publication.findOne({ event: event._id, version: 1 }).select("minute").session(session);
  const current = first && await latestPublication(event._id, session);
  return { first, current };
}

const inWindow = (minute, first) => first && minute >= first.minute && minute < first.minute + APPEAL_MINUTES;

export function memberResults(actor, id) {
  return readSnapshot(async session => {
    const { entry, event } = await memberEntry(actor, id, session);
    const festival = await getFestival(session);
    const { first, current } = await firstAndCurrent(event, session);
    const row = current?.rows.find(item => item.entry.equals(entry._id));
    const appeal = await Appeal.findOne({ event: event._id, entry: entry._id }).session(session);
    return { code: event.code, title: event.title, eligibility: eligibility(event.attendance, entry._id),
      ranking: row ? { version: current.version, averages: displayAverages(row.sums), rank: row.rank, score: row.score } : null,
      appeal, deadline: first ? first.minute + APPEAL_MINUTES : null,
      canAppeal: Boolean(row && entry.captain?.equals(actor._id) && !appeal && inWindow(festival.clockMinute, first)) };
  });
}

export function submitAppeal(actor, id, raw, key) {
  const { criterion, grounds } = readBody(raw, ["criterion", "grounds"]);
  if (!CRITERIA.includes(criterion) || typeof grounds !== "string" || !grounds.trim()) {
    throw new HttpError(400, "Select one criterion and provide written grounds.");
  }
  return withFestivalTransaction(({ clockMinute }, session) =>
    once({ key, actor: actor._id, operation: "submit appeal", input: { id, criterion, grounds: grounds.trim() } }, session, async () => {
      const { entry, event } = await memberEntry(actor, id, session);
      if (!entry.captain?.equals(actor._id)) throw new HttpError(403, "Only the recorded captain may appeal.");
      const { first, current } = await firstAndCurrent(event, session);
      if (!current?.rows.some(row => row.entry.equals(entry._id))) throw new HttpError(409, "This team has no published rank.");
      if (!inWindow(clockMinute, first)) throw new HttpError(409, "The appeal window is closed.");
      if (await Appeal.exists({ event: event._id, entry: entry._id }).session(session)) {
        throw new HttpError(409, "This team has already appealed this competition.");
      }
      const [appeal] = await Appeal.create([{ event: event._id, entry: entry._id, appellant: actor._id,
        criterion, grounds: grounds.trim(), minute: clockMinute }], { session });
      return appeal;
    }));
}

export function adminAppeals() {
  return readSnapshot(async session => {
    const appeals = await Appeal.find().sort({ minute: -1, _id: -1 }).populate("event", "code title").session(session);
    const items = [];
    for (const appeal of appeals) {
      const publication = await latestPublication(appeal.event._id, session);
      const row = publication.rows.find(item => item.entry.equals(appeal.entry));
      items.push({ ...appeal.toObject(), current: { version: publication.version, rows: publicRows(publication),
        averages: displayAverages(row.sums), disputedSum: row.sums[appeal.criterion], teamName: row.teamName } });
    }
    return { items };
  });
}

export function ruleAppeal(actor, id, raw, key) {
  if (!isRecordId(id)) throw new HttpError(400, "Invalid appeal ID.");
  const { decision, reasons, version, certifiedScore } = readBody(raw, ["decision", "reasons", "version", "certifiedScore"]);
  if (!["Accepted", "Rejected"].includes(decision) || typeof reasons !== "string" || !reasons.trim() ||
      !Number.isSafeInteger(version) || version < 1 || (decision === "Accepted" ? !validScore(certifiedScore) : certifiedScore !== undefined)) {
    throw new HttpError(400, "Specify the reviewed version, decision and reasons; acceptance requires a certified whole score from 0 through 100.");
  }
  return withFestivalTransaction(({ clockMinute }, session) =>
    once({ key, actor: actor._id, operation: "rule on appeal", input: { id, decision, reasons: reasons.trim(), version, certifiedScore } },
      session, async () => {
        const appeal = await Appeal.findById(id).session(session);
        if (!appeal) throw new HttpError(404, "Appeal not found.");
        if (appeal.ruling) throw new HttpError(409, "This appeal was already decided.");
        const event = await Event.findById(appeal.event).session(session).orFail();
        const current = await latestPublication(event._id, session);
        if (current.version !== version) {
          throw new HttpError(409, "Review the current ranking before deciding this appeal.", undefined,
            { code: "STALE_REVIEW", currentVersion: current.version });
        }
        const recipients = new Set([String(appeal.appellant)]);
        const before = current.rows.find(row => row.entry.equals(appeal.entry));
        let publication = current;
        if (decision === "Accepted") {
          if (certifiedScore * 3 === before.sums[appeal.criterion]) {
            throw new HttpError(400, "The certified score must differ from the disputed average.");
          }
          const rows = rankTeams(current.rows.map(row => ({
            ...row.toObject(),
            sums: row.entry.equals(appeal.entry) ? { ...row.toObject().sums, [appeal.criterion]: certifiedScore * 3 } : row.toObject().sums,
          })));
          [publication] = await Publication.create([{ event: event._id, version: current.version + 1, minute: clockMinute, rows }], { session });
          const oldRows = new Map(current.rows.map(row => [String(row.entry), row]));
          const changed = new Set(rows.filter(row => {
            const previous = oldRows.get(String(row.entry));
            return row.rank !== previous.rank || row.score !== previous.score;
          }).map(row => String(row.entry)));
          for (const row of eligibleRoster(event)) {
            if (changed.has(String(row.entry))) for (const member of row.members) recipients.add(String(member.user));
          }
        }
        appeal.ruling = { actor: actor._id, minute: clockMinute, decision, reasons: reasons.trim(),
          reviewedVersion: current.version, resultingVersion: publication.version, certifiedScore };
        await appeal.save({ session });
        const after = publication.rows.find(row => row.entry.equals(appeal.entry));
        await recordAudit({ event, actor, minute: clockMinute, action: "Appeal " + decision.toLowerCase(),
          before: { appeal: id, version: current.version, criterion: appeal.criterion,
            criterionSum: before.sums[appeal.criterion], rank: before.rank, score: before.score },
          after: { appeal: id, version: publication.version, ruling: appeal.ruling.toObject(),
            criterionSum: after.sums[appeal.criterion], rank: after.rank, score: after.score } }, session);
        await notify(event, recipients, { appeal: appeal._id }, "Appeal " + decision.toLowerCase(), clockMinute, session);
        return appeal;
      }));
}
