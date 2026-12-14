import * as authService from '../services/authService.js';
import { issueCsrf } from '../middleware/csrf.js';
import { ctxFrom } from '../lib/audit.js';
import { clock } from '../lib/clock.js';
import { ok, noContent } from '../lib/response.js';

const regenerate = (req) => new Promise((res, rej) => req.session.regenerate((e) => (e ? rej(e) : res())));
const save = (req) => new Promise((res, rej) => req.session.save((e) => (e ? rej(e) : res())));
const destroy = (req) => new Promise((res) => req.session.destroy(() => res()));

export async function csrf(req, res) {
  const token = req.session.csrfToken || issueCsrf(req);
  await save(req);
  ok(res, { csrfToken: token });
}

export async function login(req, res) {
  const user = await authService.login(req.valid.body, ctxFrom(req));
  await regenerate(req); // cegah session fixation
  req.session.staffId = user.id;
  req.session.lastActivity = clock.now().getTime();
  const csrfToken = issueCsrf(req);
  await save(req);
  ok(res, { user, role: user.role, csrfToken });
}

export async function logout(req, res) {
  const { audit } = await import('../lib/audit.js');
  await audit(null, ctxFrom(req), 'LOGOUT', 'tool_masters', req.staff.id);
  await destroy(req);
  res.clearCookie('tms.sid');
  noContent(res);
}

export async function me(req, res) {
  const csrfToken = req.session.csrfToken || issueCsrf(req);
  ok(res, { user: authService.publicStaff(req.staff), role: req.staff.role, csrfToken });
}
