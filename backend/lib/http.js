// Small helpers shared by every route
class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const fail = (status, message) => { throw new HttpError(status, message); };

// Wrap a handler so errors reach one place instead of crashing or leaking details
const route = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const errors = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  const known = {
    '22P02': [400, 'One of the values is not in the right format'],
    '22007': [400, 'That date is not valid'], '22008': [400, 'That date is not valid'],
    '22001': [400, 'One of the values is too long'], '22003': [400, 'That number is too large'],
    '23514': [400, 'One of the choices is not allowed'], '23502': [400, 'A required field is missing'],
    '23503': [400, 'That item no longer exists'], '23505': [409, 'That already exists'],
  }[err.code];
  if (known) return res.status(known[0]).json({ error: known[1] });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'That file is too big' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'The request could not be read' });
  console.error(`${req.method} ${req.path}:`, err);
  res.status(500).json({ error: 'Something went wrong. Please try again.', ref: err.code || undefined }); // the code names the kind of fault, never its contents
};

const blank = (v) => v === undefined || v === null || (typeof v === 'string' && !v.trim());
const clean = (v) => typeof v === 'string' ? (v.trim() || null) : v ?? null;

// Links people paste are opened and embedded, so only web addresses are allowed
const link = (v) => {
  const s = clean(v);
  if (!s) return null;
  let u; try { u = new URL(s); } catch { fail(400, 'Links must start with https://'); }
  if (!['https:', 'http:'].includes(u.protocol)) fail(400, 'Links must start with https://');
  return s;
};

// Build "SET a=$1, b=$2" from only the allowed fields that were actually sent.
// Sending an empty value clears the field; leaving it out keeps it.
const changes = (body, fields) => {
  const sets = [], values = [];
  for (const [name, rule] of Object.entries(fields)) {
    if (!(name in body)) continue;
    let v = clean(body[name]);
    if (rule.link) v = link(v);
    if (v === null && rule.required) fail(400, `${rule.label || name.replace(/_/g, ' ')} can't be empty`);
    if (v === null && rule.empty !== undefined) v = rule.empty;
    if (rule.json && v !== null) v = JSON.stringify(v);
    values.push(v); sets.push(`${name}=$${values.length}`);
  }
  return { sets, values };
};

module.exports = { fail, route, errors, blank, clean, link, changes };
