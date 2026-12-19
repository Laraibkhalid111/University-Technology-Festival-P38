// Creates the first Administrator on the isolated Task 3 database:
//   SEED_ADMIN_NAME, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD
// Run: npm --prefix Backend run create-admin
// It refuses to run if any Administrator already exists, and never prints the password.
import dotenv from "dotenv";
import mongoose from "mongoose";

import User from "../models/admin/User.js";
import { localDatabaseOptions, localDatabaseUri } from "../utils/localDatabase.js";
import { hashPassword } from "../utils/passwords.js";
import { FieldErrors, requiredEmail, requiredPassword, requiredText } from "../utils/validation.js";

dotenv.config({ path: ".env.task3.local", quiet: true });

async function main() {
  const uri = localDatabaseUri(process.env.TASK3_LOCAL_MONGODB_URI);

  const errors = new FieldErrors();
  const name = requiredText(process.env.SEED_ADMIN_NAME, "SEED_ADMIN_NAME", "SEED_ADMIN_NAME", errors);
  const email = requiredEmail(process.env.SEED_ADMIN_EMAIL, errors);
  const password = requiredPassword(process.env.SEED_ADMIN_PASSWORD, errors);
  if (Object.keys(errors.errors).length > 0) {
    throw new Error(`Fill in SEED_ADMIN_NAME, SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD in Backend/.env.task3.local. (${Object.values(errors.errors).join(" ")})`);
  }

  await mongoose.connect(uri, localDatabaseOptions);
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
