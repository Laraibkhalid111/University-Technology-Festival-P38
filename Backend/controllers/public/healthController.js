import mongoose from "mongoose";
import { supportsTransactions } from "../../utils/database.js";

// Readiness check: the API is ready only when MongoDB is connected and can run transactions.
export const getHealth = async (req, res) => {
  const connected = mongoose.connection.readyState === 1;
  let transactions = false;

  if (connected) {
    try {
      transactions = await supportsTransactions(mongoose.connection);
    } catch {
      transactions = false;
    }
  }

  const ready = connected && transactions;
  return res.status(ready ? 200 : 503).json({
    status: ready ? "ready" : "unavailable",
    database: connected ? "connected" : "disconnected",
    transactions,
  });
};
