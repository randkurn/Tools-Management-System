import { invalid } from '../lib/errors.js';

// Validasi zod terpusat. Hasil parse disimpan di req.valid.{body,query,params}.
export function validate(schemas) {
  return (req, res, next) => {
    req.valid = req.valid || {};
    for (const part of ['params', 'query', 'body']) {
      if (!schemas[part]) continue;
      const result = schemas[part].safeParse(req[part] ?? {});
      if (!result.success) {
        const details = result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
        const first = details[0];
        return next(invalid(first ? `${first.field || part}: ${first.message}` : 'Input tidak valid', details));
      }
      req.valid[part] = result.data;
    }
    next();
  };
}
