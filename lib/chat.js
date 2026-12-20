// TheTechMart assistant: the brain behind the site chat bubble.
//
// The site is the only source of truth. The catalogue comes from Supabase on every
// request (the same rows the storefront renders), the rules below are the operating
// brief, and any answer that names a rand figure not in the catalogue is replaced
// with a handover before it reaches the customer.
//
// The answers are scripted (lib/assistant.js): no model, no API, no key, no cost.
// Env: CHAT_HANDOVER_NUMBER (optional, defaults to the shop number).

const { supabase } = require('./supabase');
const ASSISTANT = require('./assistant');
const WA = process.env.CHAT_HANDOVER_NUMBER || '27716623565';

// Amounts the bot may say out loud that are not product prices.
const FIXED_AMOUNTS = new Set([200, 300, 1000, 1500]);

const HOURS = [
  { day: 0, open: 9, close: 15 }, // Sunday
  { day: 1, open: 8, close: 18 },
  { day: 2, open: 8, close: 18 },
  { day: 3, open: 8, close: 18 },
  { day: 4, open: 8, close: 18 },
  { day: 5, open: 8, close: 18 },
  { day: 6, open: 9, close: 17 }
];

function sastNow() {
  // South Africa is UTC+2 all year, no daylight saving.
  const now = new Date();
  const sast = new Date(now.getTime() + 2 * 3600 * 1000);
  return { day: sast.getUTCDay(), hour: sast.getUTCHours() };
}

function isOpen() {
  const { day, hour } = sastNow();
  const today = HOURS[day];
  return hour >= today.open && hour < today.close;
}

function nextOpening() {
  const { day, hour } = sastNow();
  const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  if (hour < HOURS[day].open) return names[day];
  return names[(day + 1) % 7];
}

function randAmounts(text) {
  const out = [];
  const re = /R\s?(\d{1,3}(?:[ \u00a0]\d{3})+|\d{3,6})/g;
  let m;
  while ((m = re.exec(text)) !== null) out.push(Number(m[1].replace(/[^\d]/g, '')));
  return out;
}

// Availability is not something the site can prove, so the bot never asserts it.
// A reply that claims stock, or answers yes to a stock question, is replaced.
const STOCK_LINE =
  'Availability is confirmed on WhatsApp on 071 662 3565 before you pay, because the stock figure on the site is not live. Our sales agent checks the actual unit for you.';

function stockClaim(reply) {
  const text = String(reply || '');
  const claims = [
    /\b(in stock|in stock now|available now|available today|available immediately|ready to ship|ready to go|sold out|out of stock|only \d+ left|\d+\s+left|\d+\s+units?\b|we have \d+|we'?ve got \d+)\b/i,
    /\b(yes|sure|definitely|absolutely|of course)\b[^.!?]{0,40}\b(in stock|available|have it|got it|left|units)\b/i
  ];
  if (!claims.some((re) => re.test(text))) return false;
  const negated =
    /\b(can'?t|cannot|can not|not able|unable|don'?t know|do not know|won'?t guess|not sure|unconfirmed|not live|isn'?t live|can'?t see|cannot see)\b[^.!?]{0,60}(in stock|available|stock|left|units?)/i.test(text);
  return !negated;
}

function grounded(reply, products) {
  const prices = new Set(products.map((p) => Number(p.price)));
  return randAmounts(reply).every((n) => prices.has(n) || FIXED_AMOUNTS.has(n));
}


// Supabase must never hold up a reply: if a query is slow, the chat carries on
// without it. Nothing here is load-bearing for answering a customer.
function withTimeout(promise, ms) {
  return Promise.race([
    Promise.resolve(promise).catch((e) => ({ error: e })),
    new Promise((resolve) => setTimeout(() => resolve({ error: new Error('timeout') }), ms))
  ]);
}

async function store(sessionId, role, content, extra) {
  try {
    await withTimeout(supabase.from('chat_messages').insert({
      session_id: sessionId,
      role,
      content: String(content || '').slice(0, 4000),
      page: (extra && extra.page) || null,
      handover: Boolean(extra && extra.handover)
    }), 900);
    await withTimeout(supabase.from('chat_sessions').upsert(
      { id: sessionId, last_seen: new Date().toISOString(), page: (extra && extra.page) || null },
      { onConflict: 'id' }
    ), 900);
  } catch (e) {
    console.warn('[chat] could not store message:', e.message);
  }
}

async function history(sessionId, limit) {
  try {
    const { data } = await withTimeout(supabase
      .from('chat_messages')
      .select('role, content')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: false })
      .limit(limit || 8), 900);
    return (data || []).reverse().map((m) => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.content }));
  } catch (e) {
    return [];
  }
}


// Spending guard. Google's project budgets are alerts with a delay, not a hard
// stop, so the bot stops itself: a conversation, an address and a day all have
// ceilings. Past any of them it hands the customer to a person instead of calling
// the model. Counts live in memory per instance, and the day is also counted from
// the chat_usage table so instances share it.
const GUARD = {
  sessionCalls: Number(process.env.CHAT_SESSION_CALLS || 40),
  ipHourlyCalls: Number(process.env.CHAT_IP_HOURLY_CALLS || 30),
  dailyCalls: Number(process.env.CHAT_DAILY_CALLS || 500)
};

const sessionCalls = new Map();
const ipCalls = new Map();
let dayCounter = { day: '', count: 0 };

function shopDay(now) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Johannesburg',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(now || new Date());
}

function clientIp(req) {
  const fwd = String((req && req.headers && req.headers['x-forwarded-for']) || '');
  return fwd.split(',')[0].trim() || (req && req.ip) || 'unknown';
}

async function callsToday() {
  const day = shopDay();
  if (dayCounter.day !== day) dayCounter = { day, count: 0 };
  try {
    // The shop day starts at midnight in Johannesburg (UTC+2, no daylight saving).
    const now = new Date();
    const sast = new Date(now.getTime() + 2 * 60 * 60 * 1000);
    sast.setUTCHours(0, 0, 0, 0);
    const since = new Date(sast.getTime() - 2 * 60 * 60 * 1000);
    const { count } = await withTimeout(supabase
      .from('chat_usage')
      .select('id', { count: 'exact', head: true })
      .gte('created_at', since.toISOString()), 700);
    if (typeof count === 'number') return Math.max(count, dayCounter.count);
  } catch (e) {
    // If the count cannot be read, the per-instance counter still applies.
  }
  return dayCounter.count;
}

function ipCallsLastHour(ip) {
  const now = Date.now();
  const list = (ipCalls.get(ip) || []).filter((t) => now - t < 60 * 60 * 1000);
  ipCalls.set(ip, list);
  return list.length;
}

// Returns a short reason when the bot must stop, or null when it may answer.
async function guardBlock(sessionId, ip) {
  if (sessionCalls.get(sessionId) >= GUARD.sessionCalls) return 'session cap';
  if (ipCallsLastHour(ip) >= GUARD.ipHourlyCalls) return 'address cap';
  if ((await callsToday()) >= GUARD.dailyCalls) return 'daily cap';
  return null;
}

function guardCount(sessionId, ip) {
  sessionCalls.set(sessionId, (sessionCalls.get(sessionId) || 0) + 1);
  const list = ipCalls.get(ip) || [];
  list.push(Date.now());
  ipCalls.set(ip, list);
  const day = shopDay();
  if (dayCounter.day !== day) dayCounter = { day, count: 0 };
  dayCounter.count += 1;
}

// Test seam: reset the in-memory counters.
function guardReset() {
  sessionCalls.clear();
  ipCalls.clear();
  dayCounter = { day: '', count: 0 };
}

const HANDOVER_LINE =
  'I am passing this to our sales agent now, and he will take it from here. You can carry on with him on WhatsApp on this same number.';

async function handleChat(req, res, products) {
  const body = req.body || {};
  const sessionId = String(body.sessionId || '').slice(0, 64);
  const page = String(body.page || '').slice(0, 200);

  if (!sessionId || sessionId.length < 8) return res.status(400).json({ error: 'bad session' });

  if (body.open) {
    await store(sessionId, 'note', 'chat opened', { page });
    return res.json({ ok: true, open: isOpen() });
  }

  if (body.handover) {
    await store(sessionId, 'note', 'handed to WhatsApp: ' + String(body.summary || ''), { page, handover: true });
    return res.json({ ok: true });
  }

  const message = String(body.message || '').trim().slice(0, 600);
  if (!message) return res.status(400).json({ error: 'empty message' });

  const open = isOpen();
  await store(sessionId, 'user', message, { page });

  const ip = clientIp(req);
  const blocked = await guardBlock(sessionId, ip);
  if (blocked) {
    console.warn('[chat] guard stopped the bot: ' + blocked);
    await store(sessionId, 'note', 'guard: ' + blocked + ', handed to a person', { page, handover: true });
    return res.json({ reply: HANDOVER_LINE, handover: true, summary: message.slice(0, 120) });
  }
  guardCount(sessionId, ip);

  let result = null;
  try {
    result = ASSISTANT.answer(message, products);
  } catch (e) {
    console.warn('[chat] assistant failed:', e.message);
  }

  if (!result) {
    await store(sessionId, 'assistant', HANDOVER_LINE, { page, handover: true });
    return res.json({ reply: HANDOVER_LINE, handover: true, summary: message.slice(0, 120) });
  }

  // Guardrail: a rand figure the catalogue does not carry never reaches the customer.
  if (result.reply && !grounded(result.reply, products)) {
    console.warn('[chat] blocked ungrounded figure in reply');
    result = { reply: HANDOVER_LINE, handover: true, quickReplies: [] };
  }

  // Guardrail: an availability promise never reaches the customer either.
  if (result.reply && stockClaim(result.reply)) {
    console.warn('[chat] blocked an availability claim in reply');
    result = { reply: STOCK_LINE, handover: true, quickReplies: [] };
  }

  if (!open && !result.handover) {
    result.reply += ' The shop is closed right now, so our sales agent will reply when we open.';
  }

  await store(sessionId, 'assistant', result.reply, { page, handover: result.handover });
  return res.json({
    reply: result.reply,
    handover: result.handover,
    quickReplies: result.quickReplies || [],
    link: result.link || null,
    summary: result.handover ? message.slice(0, 120) : ''
  });
}

module.exports = { handleChat, isOpen, grounded, stockClaim, STOCK_LINE, WA, guardReset, GUARD, ASSISTANT };
