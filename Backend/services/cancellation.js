import Entry, { ACTIVE } from "../models/participant/Entry.js";
import Event from "../models/organizer/Event.js";
import { Notice } from "../models/participant/teams.js";
import { HttpError } from "../middleware/errors.js";
import { withFestivalTransaction } from "./festivalWrites.js";
import { recordAudit } from "./audit.js";
import { closeEntryBalance } from "./finance.js";
import { expire, transition } from "./entryTransitions.js";
import { settle } from "./entries.js";
import { once } from "./operations.js";

export function cancelEvent(actor, code, key) {
  return withFestivalTransaction(({ clockMinute }, session) =>
    once({ key, actor: actor._id, operation: "cancel event", input: { code } }, session, async () => {
      const event = await Event.findOne({ code }).session(session);
      if (!event) throw new HttpError(404, "Event not found.");
      if (!event.published || event.attendance || event.cancellation) {
        throw new HttpError(409, "Only a published event whose attendance has not opened can be canceled.");
      }
      const before = { allocation: event.allocation?.toObject() ?? null, judgeIds: [...event.judgeIds],
        version: event.allocationVersion, cancellation: null };
      event.cancellation = { minute: clockMinute };
      event.allocation = undefined;
      event.judgeIds = [];
      event.allocationVersion++;
      await event.save({ session });

      const entries = await Entry.find({ event: event._id }).session(session);
      const recipients = new Set();
      let releasedEntries = 0;
      for (const entry of entries) {
        const active = ACTIVE.includes(entry.status);
        const changed = await closeEntryBalance(entry, event, clockMinute, session, "event cancellation");
        if (active || changed) for (const member of entry.members) recipients.add(String(member));
        if (active) {
          await transition(entry, "Withdrawn", clockMinute, session, event, { notify: false });
          releasedEntries++;
        } else if (entry.isModified()) await entry.save({ session });
      }
      await expire({ event: event._id }, clockMinute, session);
      const after = { allocation: null, judgeIds: [], version: event.allocationVersion,
        cancellation: { minute: clockMinute }, releasedEntries };
      const audit = await recordAudit({ event, action: "Canceled", actor, minute: clockMinute, before, after }, session);
      if (recipients.size) await Notice.insertMany([...recipients].map(recipient => ({
        event: event._id, code, minute: clockMinute, recipient, action: "Canceled", cancellationAudit: audit._id,
      })), { session });
      await settle(clockMinute, session);
      return { code, ...after };
    }));
}
