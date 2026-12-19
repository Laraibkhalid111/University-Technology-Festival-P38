// Prepares the isolated Task 3 database without duplicating or overwriting records.
//
//   npm run seed -- --check
//       Read-only readiness report. Changes nothing.
//   npm run seed -- --accounts
//       Creates the dedicated Administrator, Organizer A and Organizer B from
//       SEED_ADMIN_*, SEED_ORGANIZER_A_* and SEED_ORGANIZER_B_* if they are missing.
//       Existing accounts are left untouched. Festival and events are not touched.
//   npm run seed -- --fixture --first-date YYYY-MM-DD --confirm-lock-dates
//       On a database with no festival and no events: configures the festival, creates
//       the RELEASE.md events through normal validation, publishes seven (this PERMANENTLY
//       locks the festival dates) and advances the clock once. Run only after the owner
//       confirms the final dates. If the fixture is already present it changes nothing.
import dotenv from "dotenv";
import mongoose from "mongoose";

import Festival, { FESTIVAL_ID } from "../models/admin/Festival.js";
import User from "../models/admin/User.js";
import Event from "../models/organizer/Event.js";
import { assertTransactionSupport } from "../utils/database.js";
import { localDatabaseOptions, localDatabaseUri } from "../utils/localDatabase.js";
import { formatFestivalMinute, firstDateMidnightMinute } from "../utils/clock.js";
import { hashPassword } from "../utils/passwords.js";
import { countByState } from "../utils/state.js";
import { FieldErrors, requiredEmail, requiredPassword, requiredText } from "../utils/validation.js";
import { FIXTURE_TITLE, seedFixture } from "../seed/fixture.js";

dotenv.config({ path: ".env.task3.local", quiet: true });

const ACCOUNTS = [
  { prefix: "SEED_ADMIN", role: "Administrator", label: "Administrator" },
  { prefix: "SEED_ORGANIZER_A", role: "Organizer", label: "Organizer A" },
  { prefix: "SEED_ORGANIZER_B", role: "Organizer", label: "Organizer B" },
];

function readSeedAccount({ prefix, role, label }) {
  const errors = new FieldErrors();
  const name = requiredText(process.env[`${prefix}_NAME`], "name", `${prefix}_NAME`, errors);
  const email = requiredEmail(process.env[`${prefix}_EMAIL`], errors);
  const password = requiredPassword(process.env[`${prefix}_PASSWORD`], errors);
  if (Object.keys(errors.errors).length > 0) {
    throw new Error(`Fill in ${prefix}_NAME, ${prefix}_EMAIL and ${prefix}_PASSWORD in Backend/.env.task3.local for ${label}.`);
  }
  return { name, email, password, role, label };
}

// Creates a missing account; leaves a matching existing one alone; refuses a clash.
async function ensureAccount(account) {
  const existing = await User.findOne({ email: account.email });
  if (existing) {
    if (existing.role !== account.role) {
      throw new Error(`${account.label}: that email already belongs to a ${existing.role} account. Nothing was changed for it.`);
    }
    console.log(`${account.label}: already exists, left unchanged.`);
    return existing;
  }
  const user = await User.create({
    name: account.name,
    email: account.email,
    role: account.role,
    passwordHash: await hashPassword(account.password),
  });
  console.log(`${account.label}: created.`);
  return user;
}

async function report() {
  const festival = await Festival.findById(FESTIVAL_ID).lean();
  const users = await User.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]);
  const roles = Object.fromEntries(users.map((entry) => [entry._id, entry.count]));
  console.log(`Accounts: ${["Administrator", "Organizer", "Judge", "Participant"].map((r) => `${r} ${roles[r] ?? 0}`).join(", ")}`);
  for (const spec of ACCOUNTS) {
    const email = String(process.env[`${spec.prefix}_EMAIL`] ?? "").trim().toLowerCase();
    if (!email) {
      console.log(`${spec.label}: ${spec.prefix}_EMAIL is blank in Backend/.env.task3.local.`);
      continue;
    }
    const user = await User.findOne({ email }).lean();
    console.log(`${spec.label}: ${user ? (user.role === spec.role ? "present" : `email used by a ${user.role}`) : "missing"}.`);
  }
  if (!festival) {
    console.log("Festival: not configured.");
    console.log(`Events: ${await Event.countDocuments()} stored.`);
    return;
  }
  const gapDays = (firstDateMidnightMinute(festival.firstDate) - festival.clockMinute) / 1440;
  console.log(`Festival: "${festival.title}", first date ${festival.firstDate}, clock ${formatFestivalMinute(festival.clockMinute)} PKT.`);
  console.log(`Clock gap before the festival: ${gapDays.toFixed(2)} days (${gapDays >= 7 ? "meets" : "does not meet"} the 7-day rule).`);
  console.log(`Festival dates locked: ${festival.datesLocked ? "yes" : "no"}.`);
  const events = await Event.find().lean();
  const counts = countByState(events, festival.clockMinute);
  const published = events.filter((event) => event.published);
  const formats = [...new Set(published.map((event) => event.format))].sort();
  console.log(`Events: ${counts.total} stored. Draft ${counts.Draft}, Upcoming ${counts.Upcoming}, Open ${counts.Open}, Closed ${counts.Closed}.`);
  console.log(`Published: ${published.length} (formats: ${formats.join(", ") || "none"}).`);
  const ready =
    published.length >= 7 && formats.length === 2 && counts.Upcoming > 0 && counts.Open > 0 && counts.Closed > 0 && gapDays >= 7;
  console.log(`Submission data: ${ready ? "ready" : "not ready"}.`);
}

function argValue(name) {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const mode = ["--check", "--accounts", "--fixture"].filter((flag) => args.has(flag));
  if (mode.length !== 1) {
    throw new Error("Choose one mode: --check, --accounts or --fixture (see the comment at the top of scripts/seed.js).");
  }
  const uri = localDatabaseUri(process.env.TASK3_LOCAL_MONGODB_URI);

  let accounts = [];
  if (!args.has("--check")) accounts = ACCOUNTS.map(readSeedAccount);
  let firstDate;
  if (args.has("--fixture")) {
    firstDate = argValue("--first-date");
    if (!firstDate) throw new Error("--fixture needs --first-date YYYY-MM-DD (the confirmed first festival date).");
    if (!args.has("--confirm-lock-dates")) {
      throw new Error("--fixture publishes events, which permanently locks the festival dates. Add --confirm-lock-dates once the dates are final.");
    }
  }

  await mongoose.connect(uri, localDatabaseOptions);
  try {
    await assertTransactionSupport(mongoose.connection);
    await Promise.all(Object.values(mongoose.connection.models).map((model) => model.init()));

    if (args.has("--check")) {
      await report();
      return;
    }
    const users = [];
    for (const account of accounts) users.push(await ensureAccount(account));
    if (args.has("--fixture")) {
      const title = String(process.env.SEED_FESTIVAL_TITLE ?? "").trim() || FIXTURE_TITLE;
      const result = await seedFixture({ firstDate, title, owners: { A: users[1], B: users[2] } });
      console.log(result === "seeded" ? "Festival and events seeded." : "The fixture is already present. Nothing was changed.");
    }
    await report();
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error(error.problems ? `${error.message} ${error.problems.join(" ")}` : error.message);
  process.exit(1);
});
