// Small security helpers: response headers, per-IP rate limits and a timing-safe compare.
// Limits are kept in memory per server instance (Vercel may run several), so they slow abuse
// down rather than stop it completely. They are set high enough that normal customers, including
// several people on one mobile network address, never hit them.
const crypto = require('crypto');

function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Content-Security-Policy', "frame-ancestors 'none'");
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  next();
}

const MAX_KEYS = 5000;

// Keeps a Map of ip -> timestamps bounded: expired entries are dropped, and if it is still
// too large the oldest keys are removed. Each key holds at most `cap` timestamps.
function trimStore(store, windowMs) {
  if (store.size <= MAX_KEYS) return;
  const now = Date.now();
  for (const [k, list] of store) {
    if (!list.length || now - list[list.length - 1] >= windowMs) store.delete(k);
  }
  while (store.size > MAX_KEYS) store.delete(store.keys().next().value);
}

// On Vercel the platform overwrites X-Forwarded-For with the real client address, so req.ip
// (app has trust proxy on) is the client. Source: vercel.com/docs/headers/request-headers.
function rateLimit({ max, windowMs, message }) {
  const hits = new Map();
  return function limiter(req, res, next) {
    const now = Date.now();
    const key = req.ip || 'unknown';
    const list = (hits.get(key) || []).filter((t) => now - t < windowMs);
    list.push(now);
    if (list.length > max + 1) list.splice(0, list.length - (max + 1));
    hits.delete(key); hits.set(key, list);
    trimStore(hits, windowMs);
    if (list.length > max) {
      res.setHeader('Retry-After', String(Math.ceil(windowMs / 1000)));
      return res.status(429).json({ error: message || 'Too many requests. Please wait a few minutes, or WhatsApp us.' });
    }
    next();
  };
}

// Counts only failed attempts. A person who reaches the limit on one address is blocked on
// that address until the window ends; the limit is per server instance.
function failureLimiter({ max, windowMs }) {
  const fails = new Map();
  return {
    blocked(ip) {
      const now = Date.now();
      const list = (fails.get(ip) || []).filter((t) => now - t < windowMs);
      if (list.length) fails.set(ip, list); else fails.delete(ip);
      return list.length >= max;
    },
    fail(ip) {
      const list = fails.get(ip) || [];
      list.push(Date.now());
      if (list.length > max) list.splice(0, list.length - max);
      fails.delete(ip); fails.set(ip, list);
      trimStore(fails, windowMs);
    },
    clear(ip) { fails.delete(ip); },
    _size() { return fails.size; }
  };
}

function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a == null ? '' : a)).digest();
  const hb = crypto.createHash('sha256').update(String(b == null ? '' : b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

module.exports = { securityHeaders, rateLimit, failureLimiter, safeEqual };
