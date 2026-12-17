import Festival, { FESTIVAL_ID } from "../models/admin/Festival.js";
import Event from "../models/organizer/Event.js";
import { configureFestival, advanceClock } from "../services/festivalWrites.js";
import { createEvent, publishEvent } from "../services/eventWrites.js";
import { parseFestivalDate, parseFestivalDateTime } from "../utils/clock.js";
import { EVENT_FIELDS, readEventFields } from "../utils/eventInput.js";
import { FieldErrors } from "../utils/validation.js";

// The RELEASE.md reproducible fixture. Times are written as whole days before the first
// festival date, so the same fixture fits whichever dates the owner confirms. With a
// first date of 2027-05-20 it reproduces the RELEASE.md table exactly (May 2027, PKT).

export const FIXTURE_TITLE = "University Technology Festival";

// Initial clock (first date − 19 days, 09:00) and the final clock left for submission
// (first date − 10 days, 12:00: more than seven days before the festival).
export const INITIAL_CLOCK = { day: -19, time: "09:00" };
export const FINAL_CLOCK = { day: -10, time: "12:00" };

export const PUBLISHED_EVENTS = [
  { code: "A10", title: "Circuit Lab", owner: "A", format: "Workshop", capacity: 22, fee: 0, opens: [-12, "10:00"], closes: [-9, "12:00"],
    description: "Build and test simple electronic circuits on breadboards, from LEDs to sensors, with lab mentors on hand." },
  { code: "A2", title: "Sensor Lab", owner: "A", format: "Workshop", capacity: 12, fee: 0, opens: [-10, "12:00"], closes: [-9, "12:00"],
    description: "Connect temperature, light and motion sensors to a microcontroller and read their data live." },
  { code: "B1", title: "Robot Race", owner: "B", format: "Competition", capacity: 10, fee: 7000, opens: [-17, "09:00"], closes: [-10, "12:00"],
    description: "Teams build autonomous robots that race a marked track against the clock." },
  { code: "C1", title: "Logic Cup", owner: "A", format: "Competition", capacity: 8, fee: 500, opens: [-18, "09:00"], closes: [-15, "12:00"],
    description: "Timed rounds of logic, algorithm and puzzle challenges for teams." },
  { code: "D1", title: "Design Lab", owner: "B", format: "Workshop", capacity: 1, fee: 500, opens: [-10, "12:01"], closes: [-10, "13:00"],
    description: "A one-to-one product design review session with an industry mentor." },
  { code: "E1", title: "AI Sprint", owner: "B", format: "Competition", capacity: 20, fee: 200, opens: [-8, "10:00"], closes: [-6, "09:00"],
    description: "Teams prototype a small AI application against a shared brief in a short sprint." },
  { code: "F1", title: "Cloud Lab", owner: "A", format: "Workshop", capacity: 15, fee: 1500, opens: [-9, "12:00"], closes: [-1, "23:59"],
    description: "Deploy a web service to the cloud and learn scaling, logging and monitoring basics." },
];

// One valid unpublished draft per organizer, for privacy checks. Never published.
export const DRAFT_EVENTS = [
  { code: "A3", title: "Quantum Lab", owner: "A", format: "Workshop", capacity: 10, fee: 1000, opens: [-6, "10:00"], closes: [-5, "18:00"],
    description: "An introduction to quantum circuits using a simulator. Draft: not yet published." },
  { code: "B2", title: "Hack Night", owner: "B", format: "Competition", capacity: 12, fee: 300, opens: [-7, "09:00"], closes: [-3, "17:00"],
    description: "An overnight team hackathon on campus problems. Draft: not yet published." },
];

export const ALL_CODES = [...PUBLISHED_EVENTS, ...DRAFT_EVENTS].map((event) => event.code);

// "YYYY-MM-DD" plus whole days and "HH:mm" → "YYYY-MM-DDTHH:mm" in Pakistan time.
export function fixtureTime(firstDate, [day, time]) {
  const first = parseFestivalDate(firstDate);
  if (!first) throw new Error(`Invalid first date: ${firstDate}`);
  return `${first.plus({ days: day }).toFormat("yyyy-MM-dd")}T${time}`;
}

// The request body an organizer would send for Create Event.
export function fixtureBody(event, firstDate) {
  const { code, title, description, format, capacity, fee } = event;
  return {
    code, title, description, format, capacity, fee,
    openingTime: fixtureTime(firstDate, event.opens),
    closingTime: fixtureTime(firstDate, event.closes),
  };
}

// Describes what the database already holds, so the seed can skip or refuse safely.
export async function inspectDatabase() {
  const festival = await Festival.findById(FESTIVAL_ID).lean();
  const eventCount = await Event.countDocuments();
  const fixtureCount = await Event.countDocuments({ code: { $in: ALL_CODES } });
  return { festival, eventCount, fixtureCount };
}

// Seeds a database that has no festival and no events: configures the festival, creates
// every fixture event as a draft through normal validation, publishes the seven through
// the normal publication rules (which permanently locks the festival dates), then
// advances the clock once. owners: { A: organizerUser, B: organizerUser }.
// Returns "seeded", or "already-seeded" when the fixture is already fully present.
// Any other existing data is refused without changes.
export async function seedFixture({ firstDate, title = FIXTURE_TITLE, owners }) {
  if (!parseFestivalDate(firstDate)) throw new Error("The first date must be a real date written YYYY-MM-DD.");
  if (!owners?.A?._id || !owners?.B?._id) throw new Error("Both organizer accounts are required.");

  const before = await inspectDatabase();
  if (before.festival || before.eventCount > 0) {
    if (before.festival && before.fixtureCount === ALL_CODES.length) return "already-seeded";
    throw new Error(
      "The database already has a festival or events. The seed only fills a new database, so nothing was changed."
    );
  }

  await configureFestival({ title, firstDate, clockMinute: parseFestivalDateTime(fixtureTime(firstDate, [INITIAL_CLOCK.day, INITIAL_CLOCK.time])) });

  for (const event of [...PUBLISHED_EVENTS, ...DRAFT_EVENTS]) {
    const errors = new FieldErrors();
    const values = readEventFields(fixtureBody(event, firstDate), EVENT_FIELDS, errors);
    errors.throwIfAny(`Fixture event ${event.code} is invalid.`);
    await createEvent(owners[event.owner]._id, values);
  }
  for (const event of PUBLISHED_EVENTS) {
    await publishEvent(owners[event.owner]._id, event.code);
  }
  await advanceClock(parseFestivalDateTime(fixtureTime(firstDate, [FINAL_CLOCK.day, FINAL_CLOCK.time])));
  return "seeded";
}
