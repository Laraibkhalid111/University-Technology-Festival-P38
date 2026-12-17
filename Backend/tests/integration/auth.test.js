import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { createApp } from "../../app.js";
import User from "../../models/admin/User.js";
import Session from "../../models/admin/Session.js";
import { SESSION_COOKIE, signAccessToken } from "../../utils/tokens.js";
import { testConfig } from "../helpers/testConfig.js";
import { clearTestDatabase, connectTestDatabase, disconnectTestDatabase } from "../helpers/testDatabase.js";
import { PASSWORD, browser, createAccount, signedInAs } from "../helpers/accounts.js";

const app = createApp({ config: testConfig });

const registration = {
  name: "Ayesha Khan",
  email: "ayesha@example.com",
  password: "festival pass",
  university: "COMSATS University Islamabad",
  division: "A",
};

function sessionCookie(response) {
  return (response.headers["set-cookie"] ?? []).find((cookie) => cookie.startsWith(`${SESSION_COOKIE}=`));
}

beforeAll(connectTestDatabase);
afterAll(disconnectTestDatabase);
beforeEach(clearTestDatabase);

describe("T03 Register", () => {
  it.each(["A", "B", "C"])("registers a Participant in academic division %s", async (division) => {
    const response = await browser(app).post("/api/auth/register").send({ ...registration, division });

    expect(response.status).toBe(201);
    expect(response.body.user).toEqual({
      name: "Ayesha Khan",
      email: "ayesha@example.com",
      role: "Participant",
      university: "COMSATS University Islamabad",
      division,
    });
    const stored = await User.findOne({ email: "ayesha@example.com" }).select("+passwordHash");
    expect(stored.role).toBe("Participant");
    expect(stored.passwordHash).not.toContain("festival pass");
    expect(stored.passwordHash).toMatch(/^\$2[aby]\$/);
  });

  it("trims text, normalizes the email and stores it lowercase", async () => {
    const response = await browser(app)
      .post("/api/auth/register")
      .send({ ...registration, name: "  Ayesha Khan ", email: "  AYESHA@Example.COM " });
    expect(response.status).toBe(201);
    expect(response.body.user.email).toBe("ayesha@example.com");
    expect(response.body.user.name).toBe("Ayesha Khan");
  });

  it.each(["name", "email", "password", "university", "division"])(
    "rejects registration with %s missing and creates nothing",
    async (field) => {
      const { [field]: _omitted, ...body } = registration;
      const response = await browser(app).post("/api/auth/register").send(body);
      expect(response.status).toBe(400);
      expect(response.body.fieldErrors[field]).toBeTruthy();
      expect(await User.countDocuments()).toBe(0);
    }
  );

  it.each([
    ["division D", { division: "D" }, "division"],
    ["lowercase division", { division: "a" }, "division"],
    ["blank name", { name: "   " }, "name"],
    ["blank university", { university: "" }, "university"],
    ["whitespace-only password", { password: "    " }, "password"],
    ["invalid email", { email: "not-an-email" }, "email"],
    ["non-text name", { name: 42 }, "name"],
    ["non-text password", { password: 12345 }, "password"],
  ])("rejects %s", async (_label, change, field) => {
    const response = await browser(app).post("/api/auth/register").send({ ...registration, ...change });
    expect(response.status).toBe(400);
    expect(response.body.message).toBeTruthy();
    expect(response.body.fieldErrors[field]).toBeTruthy();
    expect(await User.countDocuments()).toBe(0);
  });

  it("accepts a one-character password because only nonblank is required", async () => {
    const response = await browser(app).post("/api/auth/register").send({ ...registration, password: "x" });
    expect(response.status).toBe(201);
  });

  it.each(["Administrator", "Organizer", "Judge", "Participant"])(
    "rejects a forged role field (%s) without creating any account",
    async (role) => {
      const response = await browser(app).post("/api/auth/register").send({ ...registration, role });
      expect(response.status).toBe(400);
      expect(response.body.message).toContain("role");
      expect(await User.countDocuments()).toBe(0);
    }
  );

  it("rejects a duplicate email regardless of case and spaces", async () => {
    await browser(app).post("/api/auth/register").send(registration);
    const response = await browser(app)
      .post("/api/auth/register")
      .send({ ...registration, email: "  Ayesha@EXAMPLE.com  ", name: "Someone Else" });
    expect(response.status).toBe(409);
    expect(response.body.message).toBe("An account with this email already exists.");
    expect(await User.countDocuments()).toBe(1);
  });

  it("keeps emails unique across roles", async () => {
    await createAccount("Organizer", { email: "shared@example.com" });
    const response = await browser(app)
      .post("/api/auth/register")
      .send({ ...registration, email: "SHARED@example.com" });
    expect(response.status).toBe(409);
    expect(await User.countDocuments({ email: "shared@example.com" })).toBe(1);
  });

  it("creates exactly one account from parallel registrations with the same email", async () => {
    const attempts = await Promise.all(
      ["a@x.com", " A@X.com", "a@X.COM ", "A@x.com", "a@x.com"].map((email) =>
        browser(app).post("/api/auth/register").send({ ...registration, email })
      )
    );
    const statuses = attempts.map((response) => response.status).sort();
    expect(statuses).toEqual([201, 409, 409, 409, 409]);
    expect(await User.countDocuments({ email: "a@x.com" })).toBe(1);
  });
});

describe("T03 Sign In", () => {
  it.each(["Participant", "Organizer", "Judge", "Administrator"])(
    "signs in a %s by email and password with a secure session cookie",
    async (role) => {
      await createAccount(role);
      const response = await browser(app)
        .post("/api/auth/signin")
        .send({ email: ` ${role.toUpperCase()}@example.com `, password: PASSWORD });

      expect(response.status).toBe(200);
      expect(response.body.user.role).toBe(role);
      const cookie = sessionCookie(response);
      expect(cookie).toMatch(/HttpOnly/i);
      expect(cookie).toMatch(/SameSite=Strict/i);
      expect(response.body).not.toHaveProperty("token");
    }
  );

  it("rejects a wrong password and an unknown email with the same reason", async () => {
    await createAccount("Participant");
    const wrongPassword = await browser(app)
      .post("/api/auth/signin")
      .send({ email: "participant@example.com", password: "wrong" });
    const unknownEmail = await browser(app)
      .post("/api/auth/signin")
      .send({ email: "nobody@example.com", password: PASSWORD });

    for (const response of [wrongPassword, unknownEmail]) {
      expect(response.status).toBe(401);
      expect(response.body.message).toBe("Incorrect email or password.");
      expect(sessionCookie(response)).toBeUndefined();
    }
    expect(await Session.countDocuments()).toBe(0);
  });

  it("rejects missing sign-in fields", async () => {
    const response = await browser(app).post("/api/auth/signin").send({ email: "" });
    expect(response.status).toBe(400);
    expect(Object.keys(response.body.fieldErrors).sort()).toEqual(["email", "password"]);
  });

  it("does not truncate long passwords: a change after byte 72 is still rejected", async () => {
    const longPassword = "p".repeat(100);
    await createAccount("Participant", { password: longPassword });
    const almost = await browser(app)
      .post("/api/auth/signin")
      .send({ email: "participant@example.com", password: `${"p".repeat(99)}q` });
    const exact = await browser(app)
      .post("/api/auth/signin")
      .send({ email: "participant@example.com", password: longPassword });
    expect(almost.status).toBe(401);
    expect(exact.status).toBe(200);
  });

  it("does not trim passwords", async () => {
    await createAccount("Participant", { password: " spaced " });
    const trimmed = await browser(app)
      .post("/api/auth/signin")
      .send({ email: "participant@example.com", password: "spaced" });
    expect(trimmed.status).toBe(401);
  });
});

describe("persistent sessions and Sign Out", () => {
  it("returns the identity from the cookie after a refresh", async () => {
    const { client } = await signedInAs(app, "Judge", { name: "Dr Judge", email: "judge@example.com" });
    const response = await client.get("/api/auth/me");
    expect(response.status).toBe(200);
    expect(response.body.user).toEqual({ name: "Dr Judge", email: "judge@example.com", role: "Judge" });
  });

  it("answers /auth/me with 401 when not signed in", async () => {
    const response = await request(app).get("/api/auth/me");
    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Please sign in to continue.");
  });

  it("revokes the session on Sign Out so the old cookie cannot be replayed", async () => {
    await createAccount("Administrator");
    const client = browser(app);
    const signIn = await client
      .post("/api/auth/signin")
      .send({ email: "administrator@example.com", password: PASSWORD });
    // Keep a copy of the cookie, as an attacker or the Back button might.
    const copiedCookie = sessionCookie(signIn).split(";")[0];

    const before = await request(app).get("/api/admin/users").set("Cookie", copiedCookie);
    expect(before.status).toBe(200);

    const signOut = await client.post("/api/auth/signout");
    expect(signOut.status).toBe(200);
    expect(sessionCookie(signOut)).toMatch(new RegExp(`^${SESSION_COOKIE}=;`));

    expect((await client.get("/api/auth/me")).status).toBe(401);
    const replay = await request(app).get("/api/admin/users").set("Cookie", copiedCookie);
    expect(replay.status).toBe(401);
    expect(await Session.countDocuments({ revokedAt: null })).toBe(0);
  });

  it("rejects a token for an expired session", async () => {
    const { client } = await signedInAs(app, "Participant");
    await Session.updateMany({}, { expiresAt: new Date(Date.now() - 1000) });
    expect((await client.get("/api/auth/me")).status).toBe(401);
  });

  it("rejects a token signed with another secret", async () => {
    const { user } = await signedInAs(app, "Administrator");
    const forged = signAccessToken({ userId: user._id, sessionId: "made-up" }, "another-secret-another-secret-123");
    const response = await request(app).get("/api/auth/me").set("Cookie", `${SESSION_COOKIE}=${forged}`);
    expect(response.status).toBe(401);
  });

  it("rejects a validly signed token whose session does not exist", async () => {
    const user = await createAccount("Administrator");
    const token = signAccessToken({ userId: user._id, sessionId: "never-created" }, testConfig.accessTokenSecret);
    const response = await request(app).get("/api/admin/users").set("Cookie", `${SESSION_COOKIE}=${token}`);
    expect(response.status).toBe(401);
  });

  it("signing in again ends the previous session of the same browser", async () => {
    const { client } = await signedInAs(app, "Participant");
    await client.post("/api/auth/signin").send({ email: "participant@example.com", password: PASSWORD });
    expect(await Session.countDocuments({ revokedAt: null })).toBe(1);
    expect(await Session.countDocuments()).toBe(2);
  });

  it("Sign Out without a session still succeeds and clears the cookie", async () => {
    const response = await browser(app).post("/api/auth/signout");
    expect(response.status).toBe(200);
  });
});

describe("cross-site request protection", () => {
  it("blocks writes without the X-Requested-With header", async () => {
    const response = await request(app).post("/api/auth/register").send(registration);
    expect(response.status).toBe(403);
    expect(response.body.message).toBe("This request was blocked because it did not come from this site.");
    expect(await User.countDocuments()).toBe(0);
  });

  it("blocks writes from an origin that is not in APP_ORIGIN", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .set("X-Requested-With", "XMLHttpRequest")
      .set("Origin", "https://evil.example.com")
      .send(registration);
    expect(response.status).toBe(403);
    expect(await User.countDocuments()).toBe(0);
  });

  it("allows reads without the header", async () => {
    const response = await request(app).get("/api/health");
    expect(response.status).toBe(200);
  });
});
