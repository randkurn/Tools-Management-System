import { db, ACTIVE_TXN_STATUSES } from '../db/knex.js';
import { overdueMinutes } from '../lib/clock.js';
import { getSetting } from './settingsService.js';

// Data publik (Guest): whitelist field. Tanpa email, telepon, atau ID internal (TC-SEC-15).
function borrowerView(mode, r) {
  if (!r.borrower_name || mode === 'none') return null;
  if (mode === 'name_department') return { name: r.borrower_name, department: r.borrower_department };
  return { name: r.borrower_name };
}

export async function dashboard({ q, category, status }) {
  const mode = (await getSetting('public_borrower_info')) || 'name_only';
  const qb = db('tools as t')
    .join('categories as c', 'c.id', 't.category_id')
    .leftJoin('transactions as x', function j() {
      this.on('x.tool_id', 't.id').andOnIn('x.status', ACTIVE_TXN_STATUSES);
    })
    .leftJoin('users as u', 'u.id', 'x.user_id')
    .leftJoin('photos as p', function joinPhoto() {
      this.on('p.tool_id', 't.id').andOnVal('p.kind', 'tool').andOnVal('p.is_active', true);
    })
    .where('t.is_active', true);

  const summaryRows = await qb.clone().select('t.current_status').count('* as n').groupBy('t.current_status');
  const by = Object.fromEntries(summaryRows.map((r) => [r.current_status, Number(r.n)]));
  const summary = {
    total: Object.values(by).reduce((a, b) => a + b, 0),
    available: by.available || 0,
    borrowed: by.borrowed || 0,
    overdue: by.overdue || 0,
    lost: by.lost || 0,
    pending: by.pending_authorization || 0,
    maintenance: by.maintenance || 0,
  };

  if (q) {
    const like = `%${q}%`;
    qb.where((w) => w.whereILike('t.name', like).orWhereILike('t.tool_code', like).orWhereILike('c.name', like).orWhereILike('t.brand', like));
  }
  if (category) qb.where('t.category_id', category);
  if (status) qb.where('t.current_status', status);

  const rows = await qb
    .select('t.tool_code', 't.name', 't.brand', 't.model', 't.current_status', 'c.id as category_id', 'c.name as category', 'x.status as txn_status',
      'x.borrowed_at', 'x.due_at', 'p.created_at as photo_at', 'u.full_name as borrower_name', 'u.department as borrower_department')
    .orderBy('t.tool_code');

  const tools = rows.map((r) => ({
    tool_code: r.tool_code,
    name: r.name,
    brand: r.brand,
    model: r.model,
    // Versi di URL berubah saat foto diganti, sehingga cache browser ikut berganti
    photo_url: r.photo_at ? `/api/public/tools/${r.tool_code}/photo?v=${new Date(r.photo_at).getTime()}` : null,
    category: r.category,
    category_id: r.category_id,
    status: r.current_status,
    borrower: ['borrowed', 'overdue', 'lost_open'].includes(r.txn_status) ? borrowerView(mode, r) : null,
    borrowed_at: ['borrowed', 'overdue'].includes(r.txn_status) ? r.borrowed_at : null,
    due_at: ['borrowed', 'overdue'].includes(r.txn_status) ? r.due_at : null,
    overdue_minutes: r.current_status === 'overdue' ? overdueMinutes(r.due_at) : 0,
  }));
  const overdue = tools.filter((t) => t.status === 'overdue').sort((a, b) => b.overdue_minutes - a.overdue_minutes);
  const categories = await db('categories').where({ is_active: true }).select('id', 'name').orderBy('name');
  return { summary, tools, overdue, categories, borrower_info: mode };
}
