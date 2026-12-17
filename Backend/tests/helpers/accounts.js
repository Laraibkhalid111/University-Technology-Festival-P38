import request from "supertest";

import User from "../../models/admin/User.js";
import { hashPassword } from "../../utils/passwords.js";
import { TEST_ORIGIN } from "./testConfig.js";

// A cookie-keeping client that behaves like the real frontend: same-site Origin and
// the X-Requested-With header that the Axios instance sends.
export function browser(app) {
  const agent = request.agent(app);
  const withHeaders = (req) => req.set("Origin", TEST_ORIGIN).set("X-Requested-With", "XMLHttpRequest");
  return {
    agent,
    get: (url) => withHeaders(agent.get(url)),
    post: (url) => withHeaders(agent.post(url)),
    put: (url) => withHeaders(agent.put(url)),
    patch: (url) => withHeaders(agent.patch(url)),
  };
}

export const PASSWORD = "correct horse battery staple";

// Creates an account directly in the isolated test database.
export async function createAccount(role, overrides = {}) {
  const base = {
    name: `${role} Person`,
    email: `${role.toLowerCase()}@example.com`,
    role,
    ...(role === "Participant" ? { university: "COMSATS", division: "A" } : {}),
  };
  const { password = PASSWORD, ...fields } = { ...base, ...overrides };
  return await User.create({ ...fields, passwordHash: await hashPassword(password) });
}

// Returns a client signed in as a new account of the given role.
export async function signedInAs(app, role, overrides = {}) {
  const user = await createAccount(role, overrides);
  const client = browser(app);
  const response = await client
    .post("/api/auth/signin")
    .send({ email: user.email, password: overrides.password ?? PASSWORD });
  if (response.status !== 200) {
    throw new Error(`Sign-in for test ${role} failed with ${response.status}`);
  }
  return { client, user };
}
