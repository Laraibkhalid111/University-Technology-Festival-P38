import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { createApp } from "../../app.js";
import User from "../../models/admin/User.js";
import { testConfig } from "../helpers/testConfig.js";
import { clearTestDatabase, connectTestDatabase, disconnectTestDatabase } from "../helpers/testDatabase.js";
import { PASSWORD, browser, createAccount, signedInAs } from "../helpers/accounts.js";

const app = createApp({ config: testConfig });

beforeAll(connectTestDatabase);
afterAll(disconnectTestDatabase);
beforeEach(clearTestDatabase);

// Every restricted endpoint (Phases 2–4), with the only role allowed to use it.
const restricted = [
  ["GET", "/api/participant/profile", "Participant", undefined],
  ["PATCH", "/api/participant/profile", "Participant", { name: "New Name" }],
  ["GET", "/api/admin/users", "Administrator", undefined],
  ["POST", "/api/admin/users", "Administrator", { name: "N", email: "n@x.com", password: "p", role: "Judge" }],
  ["GET", "/api/participant/dashboard", "Participant", undefined],
  ["GET", "/api/organizer/dashboard", "Organizer", undefined],
  ["GET", "/api/admin/dashboard", "Administrator", undefined],
  ["PUT", "/api/admin/festival", "Administrator", { title: "T", firstDate: "2027-05-20", initialClock: "2027-05-01T09:00" }],
  ["PATCH", "/api/admin/festival", "Administrator", { title: "T" }],
  ["POST", "/api/admin/festival/advance-clock", "Administrator", { clock: "2027-05-02T09:00" }],
  ["GET", "/api/organizer/events", "Organizer", undefined],
  ["POST", "/api/organizer/events", "Organizer", { code: "A10" }],
  ["GET", "/api/organizer/events/A10", "Organizer", undefined],
  ["PATCH", "/api/organizer/events/A10", "Organizer", { title: "T" }],
  ["POST", "/api/organizer/events/A10/publish", "Organizer", undefined],
  ["POST", "/api/organizer/events/A10/unpublish", "Organizer", undefined],
  ["GET", "/api/admin/events", "Administrator", undefined],
  ["GET", "/api/admin/events/A10", "Administrator", undefined],
];
const ROLES = ["Participant", "Organizer", "Judge", "Administrator"];

function send(client, method, url, body) {
  const req = client[method.toLowerCase()](url);
  return body ? req.send(body) : req;
}

describe("T07 access control", () => {
  it.each(restricted)("rejects anonymous %s %s with 401", async (method, url, _role, body) => {
    const response = await send(browser(app), method, url, body);
    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Please sign in to continue.");
  });

  for (const [method, url, allowed, body] of restricted) {
    for (const role of ROLES.filter((r) => r !== allowed)) {
      it(`rejects ${role} on ${method} ${url} with 403 and a reason`, async () => {
        const { client } = await signedInAs(app, role);
        const usersBefore = await User.countDocuments();
        const response = await send(client, method, url, body);
        expect(response.status).toBe(403);
        expect(response.body.message).toBe(`Access denied. This action is only available to: ${allowed}.`);
        expect(await User.countDocuments()).toBe(usersBefore);
      });
    }
  }

  it("never returns password hashes in any response", async () => {
    const { client: admin } = await signedInAs(app, "Administrator");
    await createAccount("Participant");
    const created = await admin.post("/api/admin/users").send({ name: "J", email: "j@x.com", password: "pw", role: "Judge" });
    const list = await admin.get("/api/admin/users");
    const me = await admin.get("/api/auth/me");
    for (const response of [created, list, me]) {
      expect(JSON.stringify(response.body)).not.toMatch(/passwordHash|\$2[aby]\$/);
    }
  });
});

describe("T04 My Profile", () => {
  it("shows the participant's own details", async () => {
    const { client } = await signedInAs(app, "Participant", { name: "Sara", university: "NUST", division: "B" });
    const response = await client.get("/api/participant/profile");
    expect(response.status).toBe(200);
    expect(response.body.user).toEqual({
      name: "Sara",
      email: "participant@example.com",
      role: "Participant",
      university: "NUST",
      division: "B",
    });
  });

  it("saves changes to name and university, trimmed", async () => {
    const { client } = await signedInAs(app, "Participant");
    const response = await client
      .patch("/api/participant/profile")
      .send({ name: "  Sara Ali ", university: " LUMS " });
    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({ name: "Sara Ali", university: "LUMS" });

    const refreshed = await client.get("/api/participant/profile");
    expect(refreshed.body.user).toMatchObject({ name: "Sara Ali", university: "LUMS" });
  });

  it("allows changing only one of the two fields", async () => {
    const { client } = await signedInAs(app, "Participant", { university: "NUST" });
    const response = await client.patch("/api/participant/profile").send({ name: "Only Name" });
    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({ name: "Only Name", university: "NUST" });
  });

  it.each([
    ["email", { email: "new@example.com" }],
    ["password", { password: "new password" }],
    ["division", { division: "C" }],
    ["role", { role: "Administrator" }],
    ["another account's id", { _id: "507f1f77bcf86cd799439011" }],
    ["email together with name", { name: "Allowed", email: "new@example.com" }],
  ])("rejects a change to %s and stores nothing", async (_label, body) => {
    const { client, user } = await signedInAs(app, "Participant");
    const before = await User.findById(user._id).select("+passwordHash").lean();

    const response = await client.patch("/api/participant/profile").send(body);
    expect(response.status).toBe(400);
    expect(response.body.message).toMatch(/cannot be set here/);

    const after = await User.findById(user._id).select("+passwordHash").lean();
    expect(after).toEqual(before);
    const signIn = await browser(app)
      .post("/api/auth/signin")
      .send({ email: "participant@example.com", password: PASSWORD });
    expect(signIn.status).toBe(200);
  });

  it.each([
    ["blank name", { name: "  " }, "name"],
    ["blank university", { university: "" }, "university"],
    ["non-text name", { name: 7 }, "name"],
  ])("rejects %s and keeps the stored value", async (_label, body, field) => {
    const { client, user } = await signedInAs(app, "Participant", { name: "Kept", university: "Kept U" });
    const response = await client.patch("/api/participant/profile").send(body);
    expect(response.status).toBe(400);
    expect(response.body.fieldErrors[field]).toBeTruthy();
    expect(await User.findById(user._id).lean()).toMatchObject({ name: "Kept", university: "Kept U" });
  });

  it("rejects an empty update", async () => {
    const { client } = await signedInAs(app, "Participant");
    const response = await client.patch("/api/participant/profile").send({});
    expect(response.status).toBe(400);
  });
});

describe("T06 Users: Create User", () => {
  it.each(["Organizer", "Judge"])("lets the Administrator create a %s who can then sign in", async (role) => {
    const { client } = await signedInAs(app, "Administrator");
    const response = await client
      .post("/api/admin/users")
      .send({ name: ` New ${role} `, email: ` NEW@Example.com `, password: "pw", role });
    expect(response.status).toBe(201);
    expect(response.body.user).toEqual({ name: `New ${role}`, email: "new@example.com", role });

    const signIn = await browser(app).post("/api/auth/signin").send({ email: "new@example.com", password: "pw" });
    expect(signIn.status).toBe(200);
    expect(signIn.body.user.role).toBe(role);
  });

  it.each(["Participant", "Administrator", "Superuser", "organizer", ""])(
    "rejects creating role %j",
    async (role) => {
      const { client } = await signedInAs(app, "Administrator");
      const response = await client
        .post("/api/admin/users")
        .send({ name: "X", email: "x@example.com", password: "pw", role });
      expect(response.status).toBe(400);
      expect(response.body.fieldErrors.role).toBeTruthy();
      expect(await User.countDocuments({ email: "x@example.com" })).toBe(0);
    }
  );

  it("rejects a duplicate email across roles", async () => {
    const { client } = await signedInAs(app, "Administrator");
    await createAccount("Participant", { email: "taken@example.com" });
    const response = await client
      .post("/api/admin/users")
      .send({ name: "X", email: "TAKEN@example.com", password: "pw", role: "Organizer" });
    expect(response.status).toBe(409);
    expect(await User.countDocuments({ email: "taken@example.com" })).toBe(1);
  });

  it("rejects extra fields such as university on staff accounts", async () => {
    const { client } = await signedInAs(app, "Administrator");
    const response = await client
      .post("/api/admin/users")
      .send({ name: "X", email: "x@example.com", password: "pw", role: "Judge", university: "U" });
    expect(response.status).toBe(400);
  });

  it("rejects blank required fields", async () => {
    const { client } = await signedInAs(app, "Administrator");
    const response = await client
      .post("/api/admin/users")
      .send({ name: " ", email: " ", password: " ", role: "Judge" });
    expect(response.status).toBe(400);
    expect(Object.keys(response.body.fieldErrors).sort()).toEqual(["email", "name", "password"]);
  });
});

describe("T06 Users: search and role filter", () => {
  let admin;

  beforeEach(async () => {
    ({ client: admin } = await signedInAs(app, "Administrator", { name: "Root Admin", email: "root@example.com" }));
    await createAccount("Organizer", { name: "Alice Organizer", email: "alice@fest.org" });
    await createAccount("Organizer", { name: "Bob Builder", email: "bob@fest.org" });
    await createAccount("Judge", { name: "Alicia Judge", email: "alicia@uni.edu" });
    await createAccount("Participant", { name: "Ali Raza", email: "ali.raza@uni.edu" });
    await createAccount("Participant", { name: "Zara", email: "abc@uni.edu" });
  });

  async function search(params) {
    const response = await admin.get(`/api/admin/users?${new URLSearchParams(params)}`);
    expect(response.status).toBe(200);
    expect(response.body.total).toBe(response.body.items.length);
    return response.body.items.map((user) => user.email);
  }

  it("lists every account when no search or role is given", async () => {
    expect(await search({})).toHaveLength(6);
  });

  it("matches name or email, trimmed and ignoring case", async () => {
    expect(await search({ q: "  ALI  " })).toEqual(["ali.raza@uni.edu", "alice@fest.org", "alicia@uni.edu"]);
    expect(await search({ q: "FEST.ORG" })).toEqual(["alice@fest.org", "bob@fest.org"]);
  });

  it("combines the search with the role filter", async () => {
    expect(await search({ q: " ali ", role: "Organizer" })).toEqual(["alice@fest.org"]);
    expect(await search({ q: "ALI", role: "Participant" })).toEqual(["ali.raza@uni.edu"]);
    expect(await search({ role: "Judge" })).toEqual(["alicia@uni.edu"]);
    expect(await search({ role: "Administrator" })).toEqual(["root@example.com"]);
  });

  it("treats punctuation literally rather than as a pattern", async () => {
    expect(await search({ q: "a.c" })).toEqual([]);
    expect(await search({ q: "ali.r" })).toEqual(["ali.raza@uni.edu"]);
    expect(await search({ q: ".*" })).toEqual([]);
  });

  it("returns an empty list with total 0 when nothing matches", async () => {
    const response = await admin.get("/api/admin/users?q=nobody-here");
    expect(response.body).toEqual({ items: [], total: 0 });
  });

  it("rejects an unknown role filter with a reason", async () => {
    const response = await admin.get("/api/admin/users?role=Superuser");
    expect(response.status).toBe(400);
    expect(response.body.message).toContain("Role must be one of");
  });
});

describe("T06 Judge identity", () => {
  it("lets a Judge sign in and see their identity, with no privileged access", async () => {
    const { client } = await signedInAs(app, "Judge", { name: "Justice Judge", email: "judge@uni.edu" });
    const me = await client.get("/api/auth/me");
    expect(me.body.user).toEqual({ name: "Justice Judge", email: "judge@uni.edu", role: "Judge" });

    expect((await client.get("/api/admin/users")).status).toBe(403);
    expect((await client.post("/api/admin/users").send({ name: "x", email: "y@z.com", password: "p", role: "Organizer" })).status).toBe(403);
    expect((await client.get("/api/participant/profile")).status).toBe(403);
  });
});

describe("unauthenticated direct requests", () => {
  it("ignores a client-supplied role header or query", async () => {
    const response = await request(app).get("/api/admin/users?role=Administrator").set("X-Role", "Administrator");
    expect(response.status).toBe(401);
  });
});
