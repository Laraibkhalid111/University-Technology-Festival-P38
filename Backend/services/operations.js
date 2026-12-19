import Operation from "../models/admin/Operation.js";
import { HttpError } from "../middleware/errors.js";

export function transactionId(req) {
  const value = req.get("Idempotency-Key");
  if (value !== undefined && !/^[a-zA-Z0-9_.:-]{1,128}$/.test(value)) {
    throw new HttpError(400, "Invalid Idempotency-Key.");
  }
  return value;
}

// Call inside the same transaction as the effects, after taking the shared write lock.
// Match the authenticated actor as well as the operation and normalized input.
export async function once({ key, actor, operation, input }, session, work) {
  if (!key) return work();
  const request = JSON.stringify(input);
  const receipt = await Operation.findById(key).session(session);
  if (receipt) {
    if (!receipt.actor.equals(actor) || receipt.operation !== operation || receipt.request !== request) {
      throw new HttpError(409, "This transaction ID was used for a different operation.", undefined, {
        code: "TRANSACTION_ID_REUSED",
      });
    }
    return receipt.result;
  }
  const result = JSON.parse(JSON.stringify(await work()));
  await Operation.create([{ _id: key, actor, operation, request, result }], { session });
  return result;
}
