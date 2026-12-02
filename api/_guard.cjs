// Shared helpers for serverless endpoints (underscore prefix = not deployed as a route)
const hits = new Map();

function sanitize(input, max = 1000) {
  if (typeof input !== 'string') return '';
  return input
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, max);
}

function rateLimit(ip, limit = 20, windowMs = 60000, now = Date.now()) {
  const rec = hits.get(ip) || { count: 0, start: now };
  if (now - rec.start > windowMs) {
    rec.count = 0;
    rec.start = now;
  }
  rec.count++;
  hits.set(ip, rec);
  return rec.count <= limit;
}

function clientIp(req) {
  return String((req.headers && req.headers['x-forwarded-for']) || 'unknown')
    .split(',')[0]
    .trim();
}

function guard(req, res, { maxBody = 100000 } = {}) {
  if (!rateLimit(clientIp(req))) {
    res.status(429).json({ error: 'Too many requests. Slow down, judge is tired.' });
    return false;
  }
  const size = Number((req.headers && req.headers['content-length']) || 0);
  if (size > maxBody) {
    res.status(413).json({ error: 'Payload too large' });
    return false;
  }
  return true;
}

module.exports = { sanitize, rateLimit, clientIp, guard, _hits: hits };
