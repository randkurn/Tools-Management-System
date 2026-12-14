// Generator kode unik dari sequence database.
const pad = (n, w = 4) => String(n).padStart(w, '0');

export async function nextToolCode(trx) {
  const { rows } = await trx.raw("SELECT nextval('tool_code_seq') AS n");
  return `TL-${pad(rows[0].n)}`;
}
export async function nextUserCode(trx) {
  const { rows } = await trx.raw("SELECT nextval('user_code_seq') AS n");
  return `USR-${pad(rows[0].n)}`;
}
export async function nextTxnCode(trx, now) {
  const { rows } = await trx.raw("SELECT nextval('txn_code_seq') AS n");
  const d = new Date(now.getTime() + 7 * 3_600_000).toISOString().slice(0, 10).replaceAll('-', '');
  return `TRX-${d}-${pad(rows[0].n)}`;
}
