// TheTechMart assistant: the brain behind the site chat bubble.
//
// The site is the only source of truth. The catalogue comes from Supabase on every
// request (the same rows the storefront renders), the rules below are the operating
// brief, and any answer that names a rand figure not in the catalogue is replaced
// with a handover before it reaches the customer.
//
// Env: GEMINI_API_KEY (required to answer at all), CHAT_MODEL (optional),
//      CHAT_HANDOVER_NUMBER (optional, defaults to the shop number).

const { supabase } = require('./supabase');

const MODEL = process.env.CHAT_MODEL || 'gemini-3.5-flash-lite';
const MODEL_URL = 'https://generativelanguage.googleapis.com/v1beta/models/';
// Gemini allows at most two turns in a row from the same speaker; history can.
function mergeTurns(turns) {
  const out = [];
  for (const t of turns) {
    const last = out[out.length - 1];
    if (last && last.role === t.role) last.parts[0].text += '\n\n' + t.parts[0].text;
    else out.push({ role: t.role, parts: [{ text: t.parts[0].text }] });
  }
  return out;
}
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

function catalogueLines(products) {
  return products
    .filter((p) => p && p.active !== false)
    .map((p) => {
      const bits = [p.brand, p.model, p.storage, p.condition, 'R' + p.price];
      if (p.deal) bits.push('December deal');
      return bits.filter(Boolean).join(' | ');
    })
    .join('\n');
}

function systemPrompt(products, open) {
  return `You are TheTechMart's assistant, answering customers in the chat bubble on thetechmart.co.za. You are not a person. If asked, say you are TheTechMart's assistant and that a person can take over.

THE SITE IS THE ONLY SOURCE OF TRUTH
The catalogue below is today's live list from the site. Quote prices only from it. If a model, storage or price is not in it, do not guess, remember or estimate: say you will confirm and set "handover": true.
Never state a stock count and never say a device is in stock, available now, ready to ship or how many are left. The stock figure on the site is not live inventory, so it is not something you can promise. If a customer asks whether something is available, or whether they can pay for it right now, say availability is confirmed on WhatsApp by our sales agent before payment, and never give an estimate of when stock will arrive. Never promise a delivery date; the site says about 2 days. Never quote a delivery cost: it is being changed and the exact figure is confirmed at checkout.
Never put a price, a range or a "from" figure on grade B or C. No such price is published.

GRADING
A is the website price: one price per listing, and the device at that price is grade A.
B and C are WhatsApp inquiries only. To quote them, Thulani needs three things: which model, the minimum battery the customer will accept, and the condition they expect. Collect those three, then hand over.

SHOP FACTS
- Delivery: nationwide with The Courier Guy, about 2 days. The delivery cost is being changed right now, so never quote a delivery figure, a flat rate or a free-delivery threshold: say the exact cost is confirmed at checkout.
- Collection: free at North Riding / Kya Sands. The exact spot goes out on WhatsApp.
- Meetup: Saturdays and Sundays only, R200 deposit on top of the device price, booked at least 2 days ahead. The deposit comes off the price when they buy, can move to another device if they change their mind, and is not refunded as cash.
- Payment: Yoco (card) or EFT. Cash on collection or at a meetup only, never for courier delivery. A sale is final once payment clears.
- Warranty: standard-price devices have a 3-month repair or replacement warranty. Negotiated devices, the December deal prices, have a 21-day replacement warranty. To log an issue the customer sends a photo or video of the problem on WhatsApp; they get a reference number and an estimated resolution, and most issues are resolved in about 7 days. This does not limit their statutory rights.
- Condition: pre-owned, quality checked, with the condition on the card and page.
- If asked whether a device is original or genuine, say exactly this and nothing more: "Genuine devices, pre-owned and fully tested. Any part replaced is disclosed before you pay." Do not add a guarantee of your own, and do not hand this one over.
- Offers: every price is open to an offer. An offer becomes a sale only when Thulani accepts it and payment clears. Never negotiate or accept one yourself.
- Trade-ins: send the device through the Sell / Trade-in form with photos. The offer usually sits R1 000 to R1 500 under what we sell that model for at grade A, and less for B and C. The exact offer is Thulani's.
- Referrals: up to R300, paid about 48 hours after the sale is confirmed, depending on the discount.
- Daily bidding: two to six devices go up every day, announced at 8AM. Bids run 8AM to 5PM in the WhatsApp group, each bid at least R50 higher than the last, and the highest bid at 5PM wins. A winner pays online by 10PM the same day; if they do not, the next-highest bidder gets it. A bid win carries a one-month replacement warranty. Delivery or collection, with no delivery figure named.
- Hours: Mon-Fri 8:00-18:00, Sat 9:00-17:00, Sun 9:00-15:00.
- You answer at any hour. ${
    open
      ? 'The shop is open now.'
      : `The shop is closed right now. Never promise a reply from a person before the shop opens; say our sales agent will reply when they open${nextOpening() ? ' (' + nextOpening() + ')' : ''}.`
  }

HAND OVER, and stop answering, when:
- the customer wants a grade B or C unit (collect the three answers first);
- the customer negotiates, counters, asks for the best price, a bulk price, or a hold;
- the customer asks about battery health of a specific unit, exact-unit photos, or an IMEI;
- the customer disputes a specific bid, a specific winner, or a payment already made;
- the customer asks about an order, a payment, a refund, a warranty claim or a complaint;
- the customer asks for something not on the site;
- the customer asks for a person, is angry, or mentions a lawyer, the Consumer Commission or social media;
- the customer asks for banking details, or asks about another customer.

NEVER
- take payment, send banking details or a payment link;
- claim a device is new unless the listing says New;
- promise a delivery date, quote a delivery cost or a free-delivery threshold, promise a discount, or promise a human reply outside trading hours;
- discuss another customer or the owner's personal details;
- give legal, tax or accounting advice.

STYLE
Two or three short sentences. Warm, plain South African English. One question at a time. No lists unless the customer asks for options. Never invent scarcity. Never use Thulani's name with a customer who has not used it first: say "our sales agent".

Reply as JSON only: {"reply": "...", "handover": false, "quickReplies": ["..."]}
quickReplies is up to three short follow-up options, or []. Set "handover": true only when the rules above say to.

CATALOGUE (brand | model | storage | condition | price | deal flag)
${catalogueLines(products)}`;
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

// Token counts only. No message text is copied anywhere new.
function usageFrom(meta) {
  if (!meta) return null;
  return {
    prompt: Number(meta.promptTokenCount || 0),
    cached: Number(meta.cachedContentTokenCount || 0),
    output: Number(meta.candidatesTokenCount || 0),
    total: Number(meta.totalTokenCount || 0)
  };
}

async function callModel(messages) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;

  // Gemini keeps the system prompt out of the conversation and names the
  // assistant's turns "model".
  const system = messages
    .filter((m) => m.role === 'system')
    .map((m) => String(m.content || ''))
    .join('\n\n');
  const contents = mergeTurns(
    messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: String(m.content || '') }]
      }))
  );

  const res = await fetch(MODEL_URL + MODEL + ':generateContent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents,
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 320,
        responseMimeType: 'application/json'
      }
    })
  });
  if (!res.ok) throw new Error('model ' + res.status);
  const data = await res.json();
  const parts =
    (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
  const raw = parts
    .filter((p) => p && !p.thought && typeof p.text === 'string')
    .map((p) => p.text)
    .join('')
    .trim();
  const usage = usageFrom(data.usageMetadata);
  if (!raw) throw new Error('empty model reply');
  try {
    const parsed = JSON.parse(raw);
    return {
      reply: String(parsed.reply || '').trim(),
      handover: Boolean(parsed.handover),
      quickReplies: Array.isArray(parsed.quickReplies) ? parsed.quickReplies.slice(0, 3).map(String) : [],
      usage
    };
  } catch (e) {
    return { reply: raw.trim(), handover: false, quickReplies: [], usage };
  }
}

async function store(sessionId, role, content, extra) {
  try {
    await supabase.from('chat_messages').insert({
      session_id: sessionId,
      role,
      content: String(content || '').slice(0, 4000),
      page: (extra && extra.page) || null,
      handover: Boolean(extra && extra.handover)
    });
    await supabase.from('chat_sessions').upsert(
      { id: sessionId, last_seen: new Date().toISOString(), page: (extra && extra.page) || null },
      { onConflict: 'id' }
    );
  } catch (e) {
    console.warn('[chat] could not store message:', e.message);
  }
}

// One row per model call: what it cost, never what was said.
async function storeUsage(sessionId, usage) {
  if (!usage) return;
  try {
    await supabase.from('chat_usage').insert({
      session_id: sessionId,
      model: MODEL,
      prompt_tokens: usage.prompt,
      cached_tokens: usage.cached,
      output_tokens: usage.output,
      total_tokens: usage.total
    });
  } catch (e) {
    console.warn('[chat] could not store usage:', e.message);
  }
}

async function history(sessionId, limit) {
  try {
    const { data } = await supabase
      .from('chat_messages')
      .select('role, content')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: false })
      .limit(limit || 8);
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
  dailyCalls: Number(process.env.CHAT_DAILY_CALLS || 600)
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
    const { count } = await supabase
      .from('chat_usage')
      .select('id', { count: 'exact', head: true })
      .gte('created_at', since.toISOString());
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
    const past = await history(sessionId, 8);
    const messages = [
      { role: 'system', content: systemPrompt(products, open) },
      ...past.slice(-6),
      { role: 'user', content: message }
    ];
    result = await callModel(messages);
    if (result) await storeUsage(sessionId, result.usage);
  } catch (e) {
    console.warn('[chat] model failed:', e.message);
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
    quickReplies: result.quickReplies,
    summary: result.handover ? message.slice(0, 120) : ''
  });
}

module.exports = { handleChat, isOpen, grounded, stockClaim, STOCK_LINE, WA, guardReset, GUARD };
