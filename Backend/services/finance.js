import Entry from "../models/participant/Entry.js";
import Event from "../models/organizer/Event.js";
import Payment from "../models/participant/Payment.js";
import Refund from "../models/participant/Refund.js";
import { HttpError } from "../middleware/errors.js";
import { recordAudit } from "./audit.js";
import { readSnapshot, withFestivalTransaction } from "./festivalWrites.js";
import { once } from "./operations.js";
import { eligibility } from "./attendance.js";

export const isRecordId = value => typeof value === "string" && /^[a-f0-9]{24}$/i.test(value);
const entryPayer = entry => entry.captain ?? entry.members[0];

function getReference(value) {
  if (typeof value !== "string" || !value.trim()) throw new HttpError(400, "Enter a payment reference.");
  const reference = value.trim();
  return { reference, referenceKey: reference.toLowerCase() };
}

function paymentAmount(value) {
  if (!Number.isSafeInteger(value) || value <= 0) throw new HttpError(400, "Enter a positive whole-rupee amount.");
  return value;
}

// All charts, guards, and statements use this same persisted ledger calculation.
async function ledger(entry, session) {
  const payments = await Payment.find({ entry: entry._id }).sort({ _id: 1 }).session(session).lean();
  const installments = await Refund.find({ entry: entry._id }).sort({ minute: 1, _id: 1 }).session(session).lean();
  const verifiedAmount = payments.filter(p => p.status === "Verified").reduce((sum, p) => sum + p.amount, 0);
  const refundsPaid = installments.reduce((sum, installment) => sum + installment.amount, 0);
  const refundEntitlement = entry.refundEntitlement ?? 0;
  return {
    payments, installments, verifiedAmount, refundsPaid, refundEntitlement,
    balance: !entry.invoice ? null : entry.balanceVoided ? 0 : entry.invoice.charge - verifiedAmount,
    refundDue: refundEntitlement - refundsPaid,
    settled: Boolean(entry.invoice && entry.invoice.charge === verifiedAmount),
  };
}

async function loadEntry(id, session) {
  if (!isRecordId(id)) throw new HttpError(400, "Invalid entry ID.");
  const entry = await Entry.findById(id).session(session);
  if (!entry) throw new HttpError(404, "Entry not found.");
  return entry;
}

async function entryStatement(entry, event, session, actor) {
  const totals = await ledger(entry, session);
  const canPay = actor?.role === "Participant" && entryPayer(entry).equals(actor._id) &&
    entry.status === "Confirmed" && !entry.balanceVoided && !event.cancellation && totals.balance > 0 &&
    !totals.payments.some(p => p.status === "Pending");
  return { entryId: entry.id, code: entry.code, title: event.title, status: entry.status,
    invoice: entry.invoice ?? null, balanceVoided: Boolean(entry.balanceVoided),
    cancellation: event.cancellation ?? null, eligibility: eligibility(event.attendance, entry._id), canPay: Boolean(canPay), ...totals };
}

export function statement(actor, { id, reference }) {
  return readSnapshot(async session => {
    if (reference !== undefined) {
      const { referenceKey } = getReference(reference);
      const payment = await Payment.findOne({ referenceKey }).session(session);
      if (!payment) throw new HttpError(404, "Payment reference not found.");
      id = String(payment.entry);
    }
    const entry = await loadEntry(id, session);
    if (actor.role !== "Administrator" && !entry.members.includes(actor._id)) {
      throw new HttpError(404, "Entry not found.");
    }
    const event = await Event.findById(entry.event).session(session).orFail();
    return entryStatement(entry, event, session, actor);
  });
}

function financeWrite(actor, key, operation, input, work) {
  return withFestivalTransaction(({ clockMinute }, session) =>
    once({ key, actor: actor._id, operation, input }, session, () => work(clockMinute, session)));
}

async function audit(event, action, actor, minute, before, after, session) {
  return recordAudit({ event, action, actor, minute, before, after }, session);
}

export function submitPayment(actor, id, body, key) {
  const { reference, referenceKey } = getReference(body.reference);
  const amount = paymentAmount(body.amount);
  return financeWrite(actor, key, "submit payment", { id, reference, amount }, async (minute, session) => {
    const entry = await loadEntry(id, session);
    if (!entryPayer(entry).equals(actor._id)) throw new HttpError(403, "Only the recorded entrant or captain may pay.");
    const event = await Event.findById(entry.event).session(session).orFail();
    const before = await ledger(entry, session);
    if (!entry.invoice || entry.status !== "Confirmed" || entry.balanceVoided || event.cancellation || before.balance <= 0) {
      throw new HttpError(409, "This entry has no payable balance.");
    }
    if (amount !== before.balance) throw new HttpError(400, "Payment must equal the outstanding balance.");
    if (before.payments.some(p => p.status === "Pending")) throw new HttpError(409, "A payment is already pending.");
    if (await Payment.exists({ referenceKey }).session(session)) throw new HttpError(409, "Payment reference already used.");
    const [payment] = await Payment.create([{
      entry: id, payer: actor._id, reference, referenceKey, amount, status: "Pending", submittedMinute: minute,
    }], { session });
    await audit(event, "Payment submitted", actor, minute, null, {
      entryId: id, paymentId: payment.id, reference, amount, status: payment.status, balance: before.balance,
    }, session);
    return entryStatement(entry, event, session, actor);
  });
}

export function decidePayment(actor, id, body, key) {
  if (!isRecordId(id)) throw new HttpError(400, "Invalid payment ID.");
  const status = body.decision === "verify" ? "Verified" : body.decision === "reject" ? "Rejected" : null;
  if (!status) throw new HttpError(400, "Choose verify or reject.");
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  if (status === "Rejected" && !reason) throw new HttpError(400, "Provide a rejection reason.");
  return financeWrite(actor, key, "decide payment", { id, status, reason }, async (minute, session) => {
    const payment = await Payment.findById(id).session(session);
    if (!payment) throw new HttpError(404, "Payment not found.");
    if (payment.status !== "Pending") throw new HttpError(409, "This payment is no longer pending.");
    const entry = await loadEntry(String(payment.entry), session);
    const event = await Event.findById(entry.event).session(session).orFail();
    const before = await ledger(entry, session);
    if (event.cancellation || entry.balanceVoided || entry.status !== "Confirmed" ||
      before.balance !== payment.amount || payment.amount <= 0) throw new HttpError(409, "This payment is no longer payable.");
    payment.set({ status, decidedMinute: minute, decidedBy: actor._id, reason: reason || undefined });
    await payment.save({ session });
    if (status === "Verified") {
      entry.invoice.settled = true;
      await entry.save({ session });
    }
    const after = await entryStatement(entry, event, session, actor);
    await audit(event, "Payment " + status.toLowerCase(), actor, minute,
      { entryId: entry.id, paymentId: id, status: "Pending", balance: before.balance },
      { entryId: entry.id, paymentId: id, status, reason: reason || undefined, balance: after.balance,
        verifiedAmount: after.verifiedAmount }, session);
    return after;
  });
}

export function pendingPayments() {
  return readSnapshot(async session => {
    const payments = await Payment.find({ status: "Pending" }).sort({ _id: 1 }).session(session).lean();
    return { items: payments };
  });
}

// Invoked by withdrawal and cancellation inside their existing festival transaction.
export async function closeEntryBalance(entry, event, minute, session, cause) {
  const before = await ledger(entry, session);
  if (entry.invoice) {
    entry.balanceVoided = true;
    entry.refundEntitlement = cause === "voluntary withdrawal"
      ? Math.floor((before.verifiedAmount * 80 + 50) / 100) : before.verifiedAmount;
  }
  for (const pending of before.payments.filter(p => p.status === "Pending")) {
    await Payment.updateOne({ _id: pending._id }, { $set: {
      status: "Voided", reason: cause, decidedMinute: minute,
    } }, { session });
    await audit(event, "Payment voided", null, minute,
      { entryId: entry.id, paymentId: pending._id, status: "Pending", amount: pending.amount },
      { entryId: entry.id, paymentId: pending._id, status: "Voided", amount: pending.amount, reason: cause }, session);
  }
  if (before.refundEntitlement !== (entry.refundEntitlement ?? 0) || (before.balance ?? 0) > 0) {
    await audit(event, "Entry balance closed", null, minute,
      { entryId: entry.id, balance: before.balance, refundEntitlement: before.refundEntitlement },
      { entryId: entry.id, balance: 0, refundEntitlement: entry.refundEntitlement ?? 0, reason: cause }, session);
  }
  return before.refundEntitlement !== (entry.refundEntitlement ?? 0);
}

export function refundEntry(actor, id, amountInput, key) {
  if (!key) throw new HttpError(400, "Refund installments require an Idempotency-Key transaction ID.");
  const amount = paymentAmount(amountInput);
  return financeWrite(actor, key, "record refund", { id, amount }, async (minute, session) => {
    const entry = await loadEntry(id, session);
    const event = await Event.findById(entry.event).session(session).orFail();
    const before = await ledger(entry, session);
    if (amount > before.refundDue) throw new HttpError(409, "The installment exceeds the unpaid refund entitlement.");
    await Refund.create([{ _id: key, entry: id, actor: actor._id, amount, minute }], { session });
    const after = await entryStatement(entry, event, session, actor);
    await audit(event, "Refund paid", actor, minute,
      { entryId: id, refundDue: before.refundDue, refundsPaid: before.refundsPaid },
      { entryId: id, refundDue: after.refundDue, refundsPaid: after.refundsPaid, amount, transactionId: key }, session);
    return after;
  });
}

export async function settledEntries(entries, session) {
  const verified = await Payment.find({ entry: { $in: entries.map(e => e._id) }, status: "Verified" })
    .select("entry amount").session(session).lean();
  const paid = new Map(verified.map(payment => [String(payment.entry), payment.amount]));
  return new Set(entries.filter(entry => entry.invoice && entry.invoice.charge === (paid.get(entry.id) ?? 0))
    .map(entry => entry.id));
}

export function financialReport({ organizer, code }) {
  if (organizer && !isRecordId(organizer)) throw new HttpError(400, "Invalid organizer ID.");
  return readSnapshot(async session => {
    const allEvents = await Event.find().select("code title ownerId published cancellation attendance.openedMinute").populate("ownerId", "name").sort({ code: 1 }).session(session);
    const events = allEvents.filter(event => (!code || event.code === code) && (!organizer || event.ownerId?.id === organizer));
    const entries = await Entry.find({ event: { $in: events.map(event => event._id) } }).session(session).lean();
    const ids = entries.map(entry => entry._id);
    const payments = await Payment.find({ entry: { $in: ids }, status: "Verified" }).session(session).lean();
    const refunds = await Refund.find({ entry: { $in: ids } }).session(session).lean();
    const counts = { Confirmed: 0, Waiting: 0, Withdrawn: 0, Expired: 0 };
    for (const entry of entries) counts[entry.status]++;
    const verifiedReceipts = payments.reduce((sum, payment) => sum + payment.amount, 0);
    const refundsPaid = refunds.reduce((sum, refund) => sum + refund.amount, 0);
    const entitlement = entries.reduce((sum, entry) => sum + (entry.refundEntitlement ?? 0), 0);
    return { counts, verifiedReceipts, refundsPaid, refundsOutstanding: entitlement - refundsPaid,
      netCashRetained: verifiedReceipts - refundsPaid,
      events: allEvents.map(event => ({ code: event.code, title: event.title, organizer: event.ownerId?.id,
        canCancel: event.published && !event.cancellation && event.attendance?.openedMinute == null })),
      organizers: Array.from(new Map(allEvents.filter(event => event.ownerId)
        .map(event => [event.ownerId.id, { id: event.ownerId.id, name: event.ownerId.name }])).values()) };
  });
}
