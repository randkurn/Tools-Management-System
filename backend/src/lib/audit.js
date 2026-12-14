import { db } from '../db/knex.js';

// Audit append-only. actor null = SYSTEM (scheduler).
export async function audit(trx, ctx, action, entityType, entityId, oldValue, newValue) {
  const q = trx || db;
  await q('audit_logs').insert({
    actor_id: ctx?.actor?.id ?? null,
    actor_role: ctx?.actor?.role ?? 'SYSTEM',
    action,
    entity_type: entityType,
    entity_id: entityId == null ? null : String(entityId),
    old_value: oldValue === undefined ? null : JSON.stringify(oldValue),
    new_value: newValue === undefined ? null : JSON.stringify(newValue),
    ip_address: ctx?.ip ?? null,
  });
}

export function ctxFrom(req) {
  let ip = req.ip || null;
  if (ip && ip.startsWith('::ffff:')) ip = ip.slice(7);
  return { actor: req.staff ? { id: req.staff.id, role: req.staff.role } : null, ip };
}
