import dotenv from "dotenv";
import mongoose from "mongoose";
import { backfillInvoices } from "../services/invoices.js";
import { assertTransactionSupport } from "../utils/database.js";
import { localDatabaseOptions, localDatabaseUri } from "../utils/localDatabase.js";

dotenv.config({ path: ".env.task3.local", quiet: true });

async function main() {
  const args = process.argv.slice(2);
  if (args.length !== 1 || !["--check", "--apply"].includes(args[0])) {
    throw new Error("Choose --check to inspect the isolated database or --apply to write missing invoices.");
  }
  await mongoose.connect(localDatabaseUri(process.env.TASK3_LOCAL_MONGODB_URI), localDatabaseOptions);
  try {
    await assertTransactionSupport(mongoose.connection);
    console.log(JSON.stringify(await backfillInvoices({ apply: args[0] === "--apply" }), null, 2));
  } finally {
    await mongoose.disconnect();
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
