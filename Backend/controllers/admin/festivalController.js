import Festival, { FESTIVAL_ID, toAdminFestival } from "../../models/admin/Festival.js";
import User, { ROLES } from "../../models/admin/User.js";
import Event from "../../models/organizer/Event.js";
import {
  advanceClock,
  configureFestival,
  readSnapshot,
  updateFestival,
} from "../../services/festivalWrites.js";
import { requiredFestivalDate, requiredFestivalDateTime } from "../../utils/festivalInput.js";
import { FieldErrors, readBody, requiredText } from "../../utils/validation.js";
import { countByState } from "../../utils/state.js";

// ADMIN DASHBOARD: festival configuration, stored clock, date lock, account totals by
// role and festival-wide event totals by state (drafts included).

async function countAccountsByRole(session) {
  const rows = await User.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]).session(session);
  const accounts = Object.fromEntries(ROLES.map((role) => [role, 0]));
  for (const row of rows) {
    if (row._id in accounts) accounts[row._id] = row.count;
  }
  accounts.total = ROLES.reduce((sum, role) => sum + accounts[role], 0);
  return accounts;
}

export const getAdminDashboardController = async (req, res) => {
  const data = await readSnapshot(async (session) => {
    const festival = await Festival.findById(FESTIVAL_ID).session(session);
    return {
      festival: festival ? toAdminFestival(festival) : null,
      accounts: await countAccountsByRole(session),
      events: countByState(
        await Event.find({}).select("published openingMinute closingMinute").session(session),
        festival?.clockMinute ?? 0
      ),
    };
  });
  return res.status(200).json(data);
};

// PUT /admin/festival: first-time setup of title, first date and initial clock.
export const configureFestivalController = async (req, res) => {
  const body = readBody(req.body, ["title", "firstDate", "initialClock"]);
  const errors = new FieldErrors();
  const title = requiredText(body.title, "title", "Festival Title", errors);
  const firstDate = requiredFestivalDate(body.firstDate, "firstDate", "First Date", errors);
  const clockMinute = requiredFestivalDateTime(body.initialClock, "initialClock", "Initial Festival Clock", errors);
  errors.throwIfAny();

  const festival = await configureFestival({ title, firstDate, clockMinute });
  return res.status(201).json({ message: "Festival saved.", festival: toAdminFestival(festival) });
};

// PATCH /admin/festival: Save the title and, while the dates are unlocked, the first date.
export const updateFestivalController = async (req, res) => {
  const body = readBody(req.body, ["title", "firstDate"]);
  const errors = new FieldErrors();
  const changes = {};
  if ("title" in body) changes.title = requiredText(body.title, "title", "Festival Title", errors);
  if ("firstDate" in body) {
    changes.firstDate = requiredFestivalDate(body.firstDate, "firstDate", "First Date", errors);
  }
  if (!("title" in body) && !("firstDate" in body)) {
    errors.add("title", "Send a new Festival Title or First Date.");
  }
  errors.throwIfAny();

  const festival = await updateFestival(changes);
  return res.status(200).json({ message: "Festival saved.", festival: toAdminFestival(festival) });
};

// POST /admin/festival/advance-clock: Advance Clock to a strictly later minute.
export const advanceClockController = async (req, res) => {
  const body = readBody(req.body, ["clock"]);
  const errors = new FieldErrors();
  const clockMinute = requiredFestivalDateTime(body.clock, "clock", "Festival Clock", errors);
  errors.throwIfAny();

  const festival = await advanceClock(clockMinute);
  return res.status(200).json({ message: "Festival clock advanced.", festival: toAdminFestival(festival) });
};
