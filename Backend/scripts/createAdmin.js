// Creates the first Administrator from private values in Backend/.env:
//   SEED_ADMIN_NAME, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD
// Run: npm --prefix Backend run create-admin
// It refuses to run if any Administrator already exists, and never prints the password.
import dotenv from "dotenv";
import mongoose from "mongoose";

import User from "../models/admin/User.js";
import { readConfig } from "../utils/env.js";
import { hashPassword } from "../utils/passwords.js";
import { FieldErrors, requiredEmail, requiredPassword, requiredText } from "../utils/validation.js";

dotenv.config({ quiet: true });

async function main() {
  const config = readConfig();

  const errors = new FieldErrors();
  const name = requiredText(process.env.SEED_ADMIN_NAME, "SEED_ADMIN_NAME", "SEED_ADMIN_NAME", errors);
  const email = requiredEmail(process.env.SEED_ADMIN_EMAIL, errors);
  const password = requiredPassword(process.env.SEED_ADMIN_PASSWORD, errors);
  if (Object.keys(errors.errors).length > 0) {
    throw new Error(`Fill in SEED_ADMIN_NAME, SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD in Backend/.env. (${Object.values(errors.errors).join(" ")})`);
  }

  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 15000 });
  try {
    await User.init();
    if (await User.exists({ role: "Administrator" })) {
      console.log("An Administrator already exists. Nothing was changed.");
      return;
    }
    if (await User.exists({ email })) {
      throw new Error("An account with SEED_ADMIN_EMAIL already exists. Nothing was changed.");
    }
    await User.create({ name, email, passwordHash: await hashPassword(password), role: "Administrator" });
    console.log(`Administrator created for ${email}.`);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error(error.problems ? `${error.message} ${error.problems.join(" ")}` : error.message);
  process.exit(1);
});
