import Audit from "../models/admin/Audit.js";

export async function recordAudit({ event, action, actor, minute, before, after }, session) {
  const [record] = await Audit.create([{
    event: event._id, code: event.code, action, actor: actor?._id ?? null,
    actorName: actor?.name ?? "System", minute, before, after,
  }], { session });
  return record;
}
