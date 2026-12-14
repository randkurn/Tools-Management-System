import { db } from '../db/knex.js';
import { notFound } from '../lib/errors.js';
import { emitStaff } from '../lib/events.js';

// Notifikasi in-app. target_role: admin / tool_master / all
export async function notifyInApp(trx, { type, title, message, transaction_id = null, tool_id = null, target_role = 'all' }) {
  const [n] = await (trx || db)('notifications')
    .insert({ type, channel: 'in_app', title, message, transaction_id, tool_id, target_role, delivery_status: 'sent', sent_at: (trx || db).fn.now() })
    .returning('*');
  emitStaff('notification', { id: n.id, type, title, target_role });
  return n;
}

// Antrekan email (diproses worker dengan retry 3x)
export async function queueEmail(trx, { type, title, message, recipient, transaction_id = null, tool_id = null }) {
  const [n] = await (trx || db)('notifications')
    .insert({ type, channel: 'email', title, message, recipient: recipient || null, transaction_id, tool_id, target_role: 'admin', delivery_status: 'pending' })
    .returning('*');
  return n;
}

function roleKey(role) {
  return role === 'ADMIN' ? 'admin' : 'tool_master';
}

export async function listNotifications(staff, { unread }, { limit, offset }) {
  const qb = db('notifications').where('channel', 'in_app').whereIn('target_role', [roleKey(staff.role), 'all']);
  if (unread) qb.where('is_read', false);
  const [{ count }] = await qb.clone().count('* as count');
  const [{ count: unreadCount }] = await db('notifications')
    .where({ channel: 'in_app', is_read: false })
    .whereIn('target_role', [roleKey(staff.role), 'all'])
    .count('* as count');
  const rows = await qb.select('*').orderBy('created_at', 'desc').limit(limit).offset(offset);
  return { rows, total: Number(count), unread: Number(unreadCount) };
}

export async function markRead(staff, id) {
  const n = await db('notifications').where({ id, channel: 'in_app' }).whereIn('target_role', [roleKey(staff.role), 'all']).first();
  if (!n) throw notFound('Notifikasi');
  const [row] = await db('notifications').where({ id }).update({ is_read: true }).returning('*');
  return row;
}

export async function markAllRead(staff) {
  const updated = await db('notifications')
    .where({ channel: 'in_app', is_read: false })
    .whereIn('target_role', [roleKey(staff.role), 'all'])
    .update({ is_read: true });
  return { updated };
}

export async function listEmailOutbox({ status }, { limit, offset }) {
  const qb = db('notifications').where('channel', 'email');
  if (status) qb.where('delivery_status', status);
  const [{ count }] = await qb.clone().count('* as count');
  const rows = await qb.select('id', 'type', 'title', 'recipient', 'delivery_status', 'retry_count', 'created_at', 'sent_at', 'tool_id', 'transaction_id')
    .orderBy('created_at', 'desc').limit(limit).offset(offset);
  return { rows, total: Number(count) };
}
