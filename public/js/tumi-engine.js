// Tumi's engine: matching, price lookup, capture flows, opening hours and the
// WhatsApp link builder. It adds no words of its own; everything it says comes from
// tumi-content.js.
//
// Nothing here calls the network. The catalogue is passed in by the widget.

import { CONTENT } from './tumi-content.js';

const STOPWORDS = new Set(
  (
    'a an the i my me we our us you your it its is are was were be been am do does did ' +
    'of on in for and or but if so to from at by with as that this these those there ' +
    'can could would should will shall may might must have has had how what when where ' +
    'why who which whom please hi hello hey ok okay just also very really about any some ' +
    'tell know want need looking look like get got give show help thanks thank'
  ).split(' ')
);

// Words customers use for the same thing.
const SYNONYMS = {
  cell: 'phone',
  cellphone: 'phone',
  cells: 'phones',
  fone: 'phone',
  fones: 'phones',
  notebook: 'laptop',
  notebooks: 'laptops',
  pc: 'laptop',
  computer: 'laptop',
  computers: 'laptops',
  ps5: 'playstation 5',
  ps4: 'playstation 4',
  ps3: 'playstation 3',
  xbox: 'xbox',
  switch: 'switch'
};

const BRANDS = ['apple', 'iphone', 'macbook', 'samsung', 'galaxy', 'sony', 'playstation', 'nintendo', 'microsoft', 'xbox', 'dell', 'hp', 'lenovo', 'asus', 'surface'];
const BRAND_OF = {
  iphone: 'apple',
  macbook: 'apple',
  galaxy: 'samsung',
  playstation: 'sony',
  xbox: 'microsoft',
  surface: 'microsoft'
};
const CATEGORY_WORDS = {
  phone: 'phones',
  phones: 'phones',
  cell: 'phones',
  smartphone: 'phones',
  smartphones: 'phones',
  laptop: 'laptops',
  laptops: 'laptops',
  notebook: 'laptops',
  console: 'consoles',
  consoles: 'consoles'
};

const PRICE_WORDS = /\b(how much|price|prices|pricing|cost|costs|rand|r\d+)\b/;
const STOCK_INTENT = /\b(stock|any left|sold out|still have|do you have|can i buy|buy it now|available)\b/;
const OFFER_INTENT = /\b(make an offer|an offer|negotiate|best price|can you do better|lower the price|do it for less|knock off|cash price|discount)\b/;
// Words that turn a question into one Tumi cannot answer from the content.
const UNSUPPORTED = ['fix', 'unlock', 'install', 'jailbreak', 'refurbish', 'rent', 'hire', 'reset', 'bypass', 'hack', 'mod', 'swap', 'exchange'];

const CHEAPER_INTENT = /\b(cheaper|cheapest|grade b|grade c|fair|fair condition|lower price|less expensive|budget|second hand|used|scratched one|dented)\b/;

// ---- text helpers --------------------------------------------------------------

export function normalise(text) {
  return String(text == null ? '' : text)
    .toLowerCase()
    .replace(/[\u2018\u2019']/g, '')
    // A plus is part of the model name (Galaxy S23+ is not a Galaxy S23), so it
    // becomes a word instead of being stripped.
    .replace(/\+/g, ' plus ')
    .replace(/[^a-z0-9%\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// The same text with the customer's words mapped to ours, used for matching.
export function expand(text) {
  return normalise(text)
    .split(' ')
    .map((t) => SYNONYMS[t] || t)
    .join(' ');
}

export function tokens(text) {
  const out = [];
  for (const raw of normalise(text).split(' ')) {
    if (!raw) continue;
    out.push(SYNONYMS[raw] || raw);
  }
  // Synonyms can expand to two words (ps5 -> playstation 5).
  return out.join(' ').split(' ').filter(Boolean);
}

export function hasPhrase(haystackNormalised, phrase) {
  const p = normalise(phrase);
  if (!p) return false;
  return (' ' + haystackNormalised + ' ').indexOf(' ' + p + ' ') >= 0;
}

export function formatPrice(n) {
  return 'R' + String(Number(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

export function trimWords(text, max) {
  const s = String(text || '').trim().replace(/\s+/g, ' ');
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const at = cut.lastIndexOf(' ');
  return (at > 0 ? cut.slice(0, at) : cut).replace(/[\s.,;:!?-]+$/, '') + '...';
}

function fill(template, values) {
  return String(template || '').replace(/\{(\w+)\}/g, (m, key) =>
    values[key] == null ? '' : String(values[key])
  );
}

// ---- catalogue -----------------------------------------------------------------

export function storageKey(storage) {
  return normalise(storage).replace(/\s+/g, '');
}

export function storageLabel(storage) {
  return String(storage || '').replace(/\s*\(.*?\)\s*/g, ' ').trim();
}

function dropSizes(phrase) {
  const toks = phrase.split(' ');
  const out = [];
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (t === 'inch' || t === 'inches') continue;
    if (/^\d+(\.\d+)?$/.test(t) && (toks[i + 1] === 'inch' || toks[i + 1] === 'inches')) continue;
    out.push(t);
  }
  return out.join(' ').trim();
}

// Every phrase a customer might type for this listing. Deliberately conservative:
// a model number is never dropped, so 13 can never match 13 Pro and M1 never M2.
export function aliasesFor(product) {
  const raw = String(product.model || '');
  const paren = (raw.match(/\(([^)]*)\)/g) || []).map((s) => s.slice(1, -1)).join(' ');
  const base = raw.replace(/\([^)]*\)/g, ' ');
  const full = normalise(raw);
  const set = new Set([full]);
  const withParen = normalise(base + ' ' + paren);
  if (withParen) set.add(withParen);
  const baseOnly = normalise(base);
  if (baseOnly) set.add(baseOnly);
  const noSize = dropSizes(full);
  if (noSize) set.add(noSize);
  const noSizeBase = dropSizes(baseOnly);
  if (noSizeBase) set.add(noSizeBase);
  return [...set].filter(Boolean);
}

export function isQuotable(product) {
  const key = normalise(product.condition);
  return CONTENT.quotable[key] === true;
}

export function gradeWord(product) {
  const key = normalise(product.condition);
  return CONTENT.gradeWord[key] || 'grade A';
}

export function warrantyWord(product) {
  return product.deal || product.bn ? CONTENT.warranty.deal : CONTENT.warranty.standard;
}

export function isConsole(product) {
  return normalise(product.category) === 'consoles';
}

export function isLaptop(product) {
  return normalise(product.category) === 'laptops';
}

function productName(product) {
  return String(product.brand || '').trim() + ' ' + String(product.model || '').trim();
}

function brandOfMessage(msgNorm, toks) {
  for (const b of BRANDS) {
    if (toks.indexOf(b) >= 0) return BRAND_OF[b] || b;
  }
  return null;
}

// Which listing, or listings, the message names. Longest alias wins, so
// "iphone 13 pro max" never resolves to "iPhone 13".
export function findListings(message, products) {
  const norm = expand(message);
  const toks = tokens(message);
  const brand = brandOfMessage(norm, toks);
  const hits = [];
  for (const p of products || []) {
    let best = null;
    for (const a of aliasesFor(p)) {
      if (hasPhrase(norm, a) && (!best || a.length > best.length)) best = a;
    }
    if (best) hits.push({ product: p, alias: best });
  }
  if (!hits.length) return { listings: [], alias: null, brand };
  const longest = Math.max(...hits.map((h) => h.alias.length));
  let top = hits.filter((h) => h.alias.length === longest);
  if (brand) {
    const sameBrand = top.filter((h) => normalise(h.product.brand) === brand);
    if (sameBrand.length) top = sameBrand;
  }
  return { listings: top.map((h) => h.product), alias: top[0].alias, brand };
}

function storageAsked(message, candidates) {
  const norm = expand(message);
  const explicit = norm.match(/(\d{1,4})\s?(gb|tb)\b/);
  if (explicit) return explicit[1] + explicit[2];
  const toks = tokens(message);
  for (const p of candidates) {
    const key = storageKey(p.storage);
    const num = (key.match(/^(\d+)/) || [])[1];
    if (num && toks.indexOf(num) >= 0) return key;
  }
  return null;
}

function lowestPrice(list) {
  return list.reduce((min, p) => (min == null || Number(p.price) < min ? Number(p.price) : min), null);
}

function uniqueStorages(list) {
  const seen = new Set();
  const out = [];
  for (const p of list) {
    const key = storageKey(p.storage);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push({ key, label: storageLabel(p.storage), price: Number(p.price), product: p });
  }
  return out;
}

// The words the versions have in common: "MacBook Air", "PlayStation 5 Slim".
function commonModelName(list) {
  const parts = list.map((p) => String(p.model || '').split(/\s+/));
  if (!parts.length) return '';
  const first = parts[0];
  const out = [];
  for (let i = 0; i < first.length; i++) {
    if (parts.every((p) => p[i] && p[i].toLowerCase() === first[i].toLowerCase())) out.push(first[i]);
    else break;
  }
  return out.join(' ') || first[0];
}

function listWords(items) {
  if (items.length <= 1) return items.join('');
  return items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
}

// The words the customer typed for the device, used in the "I cannot find" answer.
export function typedThing(message) {
  let s = normalise(message)
    .replace(/\b(how much is|how much are|how much for|what is the price of|whats the price of|price of|price for|the price of|cost of|do you have|do you sell|is there a|is there an|i want|i am looking for|looking for)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  s = s.replace(/\b(please|thanks|thank you)\b/g, '').replace(/\s+/g, ' ').trim();
  s = s.replace(/^(a|an|the|is|for)\s+/, '').trim();
  return s;
}

// ---- opening hours -------------------------------------------------------------

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAY_NAMES = { Sun: 'Sunday', Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday' };

export function shopClock(now) {
  const date = now instanceof Date ? now : new Date(now || Date.now());
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Johannesburg',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).formatToParts(date);
  const get = (t) => (parts.find((p) => p.type === t) || {}).value;
  const dayName = get('weekday');
  const hour = Number(get('hour')) % 24;
  const minute = Number(get('minute'));
  return { dayName, day: WEEKDAYS.indexOf(dayName), hour, minute, minutes: hour * 60 + minute };
}

function clockWord(hour) {
  if (hour === 0) return '12am';
  if (hour < 12) return hour + 'am';
  if (hour === 12) return '12pm';
  return hour - 12 + 'pm';
}

export function shopState(now) {
  const clock = shopClock(now);
  const today = CONTENT.hours[clock.day];
  const open = Boolean(today) && clock.minutes >= today.open * 60 && clock.minutes < today.close * 60;
  if (open) return { open: true, next: null, clock };

  let next = null;
  for (let offset = 0; offset < 8 && !next; offset++) {
    const day = (clock.day + offset) % 7;
    const hours = CONTENT.hours[day];
    if (!hours) continue;
    if (offset === 0 && clock.minutes >= hours.open * 60) continue;
    const when = clockWord(hours.open);
    if (offset === 0) next = 'today at ' + when;
    else if (offset === 1) next = 'tomorrow at ' + when;
    else next = 'on ' + WEEKDAY_NAMES[WEEKDAYS[day]] + ' at ' + when;
  }
  return { open: false, next: next || 'tomorrow at 8am', clock };
}

export function closedLine(now) {
  const state = shopState(now);
  if (state.open) return null;
  return fill(CONTENT.closedLine, { next: state.next });
}

export function greetingWord(now) {
  const { hour } = shopClock(now);
  if (hour < 12) return CONTENT.greetings.morning;
  if (hour < 17) return CONTENT.greetings.afternoon;
  return CONTENT.greetings.evening;
}

// ---- WhatsApp ------------------------------------------------------------------

export function waLink(text) {
  return 'https://wa.me/' + CONTENT.whatsapp.number + '?text=' + encodeURIComponent(String(text || ''));
}

export function unknownTemplate(question) {
  return fill(CONTENT.templates.unknown, { question: trimWords(question, 300) });
}

// ---- matching ------------------------------------------------------------------

export function entryById(id) {
  return CONTENT.entries.find((e) => e.id === id) || null;
}

function entryByQuestion(text) {
  const n = normalise(text);
  return CONTENT.entries.find((e) => normalise(e.question) === n) || null;
}

function smallTalkFor(text) {
  const n = normalise(text);
  let best = null;
  let bestLen = 0;
  for (const item of CONTENT.smallTalk) {
    for (const w of item.words) {
      const wn = normalise(w);
      if (hasPhrase(n, wn) && wn.length > bestLen) {
        best = item;
        bestLen = wn.length;
      }
    }
  }
  return best;
}

function keywordAnswer(text) {
  const norm = expand(text);
  const toks = tokens(text);
  const main = toks.filter((t) => !STOPWORDS.has(t) && t.length > 1);
  if (!main.length) return null;
  const scored = [];
  for (const entry of CONTENT.entries) {
    const matched = (entry.keywords || []).filter((k) => hasPhrase(norm, k));
    if (!matched.length) continue;
    const covered = main.filter((w) => matched.some((k) => normalise(k).split(' ').indexOf(w) >= 0));
    scored.push({ entry, score: matched.length, coverage: covered.length / main.length, matched });
  }
  if (!scored.length) return null;
  scored.sort((a, b) => b.score - a.score || b.coverage - a.coverage);
  const best = scored[0];
  const runnerUp = scored[1];
  if (best.score < 1) return null;
  if (best.coverage < 0.5) return null;
  if (runnerUp && runnerUp.score >= best.score) return null;
  // A word that changes the question, like "fix", must be answered by the entry or
  // the question goes to a person. "do you fix laptops" is not a laptop question.
  const uncovered = main.filter((w) => UNSUPPORTED.indexOf(w) >= 0 && !best.matched.some((k) => normalise(k).split(' ').indexOf(w) >= 0));
  if (uncovered.length) return null;
  return best.entry;
}

// ---- price lookup --------------------------------------------------------------

function priceReply(message, products) {
  const found = findListings(message, products);
  const norm = expand(message);
  const toks = tokens(message);

  if (!found.listings.length) {
    // Brand only or category only: give the range, quotable listings only.
    const brand = found.brand;
    const category = Object.keys(CATEGORY_WORDS).map((k) => (toks.indexOf(k) >= 0 ? CATEGORY_WORDS[k] : null)).find(Boolean);
    const pool = (products || []).filter((p) => isQuotable(p));
    let scope = null;
    let label = null;
    if (brand) {
      scope = pool.filter((p) => normalise(p.brand) === brand);
      label = brand === 'apple' ? 'Apple' : brand.charAt(0).toUpperCase() + brand.slice(1);
    } else if (category) {
      scope = pool.filter((p) => normalise(p.category) === category);
      label = category;
    }
    if (scope && scope.length) {
      const low = lowestPrice(scope);
      const high = scope.reduce((max, p) => Math.max(max, Number(p.price)), 0);
      const models = [];
      const seen = new Set();
      for (const p of scope.slice().sort((a, b) => Number(a.price) - Number(b.price))) {
        if (seen.has(p.model)) continue;
        seen.add(p.model);
        models.push(p);
        if (models.length === 4) break;
      }
      const text = [fill(CONTENT.priceAnswers.brandOrCategory, { what: label, lowest: formatPrice(low), highest: formatPrice(high) })];
      if (category === 'laptops') text.push(CONTENT.priceLines.laptop);
      return {
        text: text.join(' '),
        chips: models.map((p) => ({ label: p.model, kind: 'text' })),
        handover: false
      };
    }
    const typed = typedThing(message);
    if (!typed) return null;
    return {
      text: fill(CONTENT.priceAnswers.notInCatalogue, { typed }),
      handover: true,
      waText: fill(CONTENT.priceAnswers.unlistedModelPrefill, { typed }),
      chips: []
    };
  }

  const quotable = found.listings.filter((p) => isQuotable(p));
  const name = found.listings[0].model;

  if (!quotable.length) {
    // A listing that is not grade A: no price, ever. Run the enquiry capture.
    return {
      text: CONTENT.priceAnswers.notQuotable,
      handover: true,
      startFlow: 'enquiry',
      flowPreset: { model: productName(found.listings[0]) },
      chips: []
    };
  }

  const asked = storageAsked(message, quotable);
  const storages = uniqueStorages(quotable);

  if (!asked && storages.length > 1) {
    const cheapest = storages.reduce((min, s) => (s.price < min.price ? s : min), storages[0]);
    return {
      text: fill(CONTENT.priceAnswers.severalStorages, {
        model: name,
        storages: listWords(storages.map((s) => s.label)),
        lowest: formatPrice(cheapest.price),
        cheapest: cheapest.label
      }),
      chips: storages.slice(0, 4).map((s) => ({ label: s.label, kind: 'text' })),
      handover: false
    };
  }

  if (asked && !storages.some((s) => s.key === asked)) {
    return {
      text: fill(CONTENT.priceAnswers.storageNotListed, {
        model: name,
        storage: asked.toUpperCase(),
        storages: listWords(storages.map((s) => s.label))
      }),
      handover: true,
      waText: fill(CONTENT.priceAnswers.storageNotListedPrefill, { model: name, storage: asked.toUpperCase() }),
      chips: []
    };
  }

  const candidates = asked ? quotable.filter((p) => storageKey(p.storage) === asked) : quotable;
  if (candidates.length > 1) {
    // Two versions of the same device, for example the disc and digital consoles.
    return {
      text: fill(CONTENT.priceAnswers.severalVersions, { model: commonModelName(candidates) }),
      chips: candidates.slice(0, 4).map((p) => ({ label: p.model, kind: 'text' })),
      handover: false
    };
  }

  const product = candidates[0] || quotable[0];
  const lines = [
    fill(CONTENT.priceLines.price, {
      model: name,
      storage: storageLabel(product.storage),
      price: formatPrice(product.price),
      grade: gradeWord(product),
      warranty: warrantyWord(product)
    })
  ];
  if (isLaptop(product)) lines.push(CONTENT.priceLines.laptop);
  if (isConsole(product)) lines.push(CONTENT.priceLines.console);
  lines.push(isConsole(product) ? CONTENT.priceLines.confirmConsole : CONTENT.priceLines.confirmPhone);

  const chips = [{ label: CONTENT.priceAnswers.viewIt, kind: 'link', href: '/product?id=' + encodeURIComponent(product.id) }];
  const prefill = fill(CONTENT.priceAnswers.preOrderPrefill, {
    model: product.model,
    storage: storageLabel(product.storage),
    price: formatPrice(product.price)
  });
  chips.push({
    label: isLaptop(product) ? CONTENT.priceAnswers.preOrder : CONTENT.askOnWhatsApp,
    kind: 'wa',
    waText: isLaptop(product) ? prefill : 'Hi TheTechMart, I am interested in the ' + name + ' ' + storageLabel(product.storage) + ' (' + formatPrice(product.price) + '). Is it available?'
  });
  chips.push({ label: entryById('delivery').question, kind: 'entry' });
  chips.push({ label: entryById('warranty').question, kind: 'entry' });

  return { text: lines.join(' '), chips, handover: false };
}

// ---- session -------------------------------------------------------------------

export function createTumi(options) {
  const opts = options || {};
  const products = opts.products || [];
  const nowFn = opts.now || (() => new Date());
  const random = opts.random || Math.random;
  let seen = Boolean(opts.seen);
  let flow = null;
  let lastMessage = '';

  const now = () => nowFn();

  function afterHours(reply) {
    if (!reply || !reply.handover) return reply;
    const line = closedLine(now());
    if (line) reply.text = reply.text + ' ' + line;
    return reply;
  }

  function entryChips(entry) {
    const chips = [];
    for (const id of entry.related || []) {
      if (id.indexOf('flow:') === 0) {
        chips.push({ label: CONTENT.startLabel, kind: 'flow', flow: id.slice(5) });
        continue;
      }
      const related = entryById(id);
      if (related) chips.push({ label: related.question, kind: 'entry' });
    }
    chips.push({ label: CONTENT.startOver, kind: 'startover' });
    return chips.slice(0, 5);
  }

  function entryReply(entry) {
    if (entry.flow) {
      const started = startFlow(entry.flow, {}, { skipIntro: true });
      return Object.assign({}, started, { text: entry.answer + ' ' + started.text });
    }
    const reply = { text: entry.answer, chips: entryChips(entry), handover: Boolean(entry.handover) };
    if (entry.link) reply.link = entry.link;
    if (entry.handover) {
      if (entry.prefill) reply.waText = entry.prefill;
      else reply.waText = fill(CONTENT.templates.other, { question: trimWords(lastMessage || entry.question, 300) });
    }
    return afterHours(reply);
  }

  function greeting() {
    const set = seen ? CONTENT.returning : CONTENT.firstVisit;
    const pick = set[Math.floor(random() * set.length) % set.length];
    seen = true;
    return {
      text: fill(pick, { greeting: greetingWord(now()) }),
      chips: CONTENT.routes.map((r) => ({ label: r.label, kind: 'route', route: r.id })),
      handover: false,
      kind: 'greeting'
    };
  }

  function routeReply(routeId) {
    const route = CONTENT.routes.find((r) => r.id === routeId);
    if (!route) return greeting();
    return {
      text: route.line,
      chips: route.chips.map((c) => chipFor(c)),
      handover: false
    };
  }

  function chipFor(spec) {
    if (spec.indexOf('flow:') === 0) return { label: CONTENT.startLabel, kind: 'flow', flow: spec.slice(5) };
    const entry = entryById(spec);
    return { label: entry ? entry.question : spec, kind: 'entry', entryId: spec };
  }

  // ---- captures ----

  function baseSteps(flowId) {
    const flowDef = CONTENT.captures[flowId];
    if (!flowDef) return [];
    return typeof flowDef.steps === 'string' ? CONTENT.captures[flowDef.steps].steps : flowDef.steps;
  }

  // A step can depend on an earlier answer (battery only for iPhones, never for
  // consoles), so the list is worked out from the answers so far, not once at start.
  function stepApplies(step, answers) {
    const device = normalise(answers.device || answers.model || '');
    if (step.when === 'iphone') return device.indexOf('iphone') >= 0 || device.indexOf('apple') >= 0;
    if (step.when === 'hasBattery') return !/\b(playstation|ps4|ps5|ps3|xbox|nintendo|switch|wii|console)\b/.test(device);
    return true;
  }

  function flowSteps() {
    return baseSteps(flow.id).filter((step) => stepApplies(step, flow.answers));
  }

  function flowPrompt() {
    const steps = flowSteps();
    const step = steps[flow.index];
    if (!step) return flowSummary();
    const total = steps.length;
    const label = fill(CONTENT.captureLabels.stepOf, { n: flow.index + 1, total });
    const optional = flow.pendingText && step.thenOptionalText ? step.thenOptionalText : null;
    const reply = {
      text: optional ? optional.prompt : step.prompt,
      kind: 'capture',
      chips: [],
      handover: false,
      progress: label,
      input: { type: 'text', stepId: step.id }
    };
    if (!optional) {
      if (step.type === 'chips') reply.chips = step.options.map((o) => ({ label: o, kind: 'option', value: o }));
      if (step.type === 'multichips') {
        reply.input = { type: 'multichips', stepId: step.id, options: step.options, continueLabel: CONTENT.continueLabel };
        reply.chips = step.options.map((o) => ({ label: o, kind: 'toggle', value: o }));
      }
    }
    reply.chips = reply.chips.concat([
      { label: CONTENT.back, kind: 'back' },
      { label: CONTENT.startOver, kind: 'startover' }
    ]);
    return reply;
  }

  // One answer as it should read in the summary and in the WhatsApp text.
  function answerFor(step) {
    let value = flow.answers[step.id];
    if (step.id === 'condition' && flow.answers.conditionDetails) value = value + ', ' + flow.answers.conditionDetails;
    if (step.id === 'repairs' && flow.answers.repairsDetail) value = flow.answers.repairsDetail;
    return value == null || value === '' ? CONTENT.none : String(value);
  }

  function flowSummary() {
    const flowDef = CONTENT.captures[flow.id];
    const rows = flowSteps().map((step) => ({
      label: step.summary,
      value: answerFor(step),
      stepId: step.id
    }));
    return afterHours({
      kind: 'summary',
      text: flowDef.outro,
      summary: { rows, flow: flow.id },
      note: flow.id === 'enquiry' ? null : CONTENT.captureLabels.disclaimer,
      submit: {
        label: flow.id === 'enquiry' ? CONTENT.captureLabels.submitEnquiry : CONTENT.captureLabels.submit,
        waText: flowTemplate()
      },
      handover: true,
      chips: [{ label: CONTENT.startOver, kind: 'startover' }]
    });
  }

  function flowTemplate() {
    const flowDef = CONTENT.captures[flow.id];
    const template = CONTENT.templates[flowDef.template];
    const values = {};
    for (const step of flowSteps()) values[step.id] = answerFor(step);
    for (const key of ['device', 'storage', 'condition', 'battery', 'accessories', 'repairs', 'name', 'number', 'model']) {
      if (values[key] == null) values[key] = flow.answers[key] == null || flow.answers[key] === '' ? CONTENT.none : flow.answers[key];
    }
    return fill(template, values);
  }

  function startFlow(flowId, preset, options) {
    const skipIntro = Boolean(options && options.skipIntro);
    const flowDef = CONTENT.captures[flowId];
    if (!flowDef) return null;
    flow = { id: flowId, answers: Object.assign({}, preset || {}), index: 0, pendingText: false, editReturn: false };
    // A preset answer skips its step.
    let guard = 0;
    while (flowSteps()[flow.index] && flow.answers[flowSteps()[flow.index].id] != null && guard++ < 20) flow.index++;
    const prompt = flowPrompt();
    return {
      text: (skipIntro ? '' : flowDef.intro + ' ') + prompt.text,
      kind: 'capture',
      chips: prompt.chips,
      input: prompt.input,
      progress: prompt.progress,
      handover: false
    };
  }

  function validate(step, value) {
    const v = String(value || '').trim();
    if (!v) return fill(CONTENT.validation.empty, { startOver: CONTENT.startOver });
    if (step.validate === 'percent') {
      const n = Number(v.replace('%', '').trim());
      if (!Number.isFinite(n) || n < 1 || n > 100) return CONTENT.validation.percent;
      return null;
    }
    if (step.validate === 'phone') {
      const digits = v.replace(/[\s()-]/g, '');
      if (!/^(\+27\d{9}|0\d{9})$/.test(digits)) return CONTENT.validation.phone;
      return null;
    }
    return null;
  }

  function flowAnswer(value) {
    const step = flowSteps()[flow.index];
    if (!step) return flowSummary();

    if (flow.pendingText) {
      const text = String(value || '').trim();
      if (step.thenOptionalText) {
        flow.answers[step.id + 'Details'] = text;
        if (step.id === 'condition') flow.answers.conditionDetails = text;
        if (step.id === 'repairs') flow.answers.repairsDetail = text;
      }
      flow.pendingText = false;
      flow.index++;
      return advance();
    }

    if (step.type === 'chips' || step.type === 'multichips') {
      const list = Array.isArray(value) ? value : [value];
      const allowed = step.options;
      const picked = list.filter((v) => allowed.indexOf(v) >= 0);
      if (!picked.length) return flowPrompt();
      let answer;
      if (step.type === 'multichips') {
        answer = picked.indexOf('Nothing else') >= 0 && picked.length > 1
          ? picked.filter((p) => p !== 'Nothing else')
          : picked;
        flow.answers[step.id] = answer.join(', ');
      } else {
        answer = picked[0];
        flow.answers[step.id] = answer;
      }
      if (step.thenOptionalText) {
        const wantsText = step.id === 'repairs' ? answer === 'Yes' : answer !== 'Like new';
        if (wantsText) {
          flow.pendingText = true;
          return flowPrompt();
        }
      }
      flow.index++;
      return advance();
    }

    const error = validate(step, value);
    if (error) {
      const prompt = flowPrompt();
      return Object.assign({}, prompt, { text: error + ' ' + prompt.text, error: true });
    }
    flow.answers[step.id] = String(value).trim();
    flow.index++;
    return advance();
  }

  function advance() {
    if (flow.editReturn) {
      flow.editReturn = false;
      flow.index = flowSteps().length;
      return flowSummary();
    }
    if (flow.index >= flowSteps().length) return flowSummary();
    return flowPrompt();
  }

  function flowBack() {
    if (!flow) return greeting();
    if (flow.pendingText) {
      flow.pendingText = false;
      return flowPrompt();
    }
    if (flow.index === 0) {
      flow = null;
      return greeting();
    }
    flow.index = Math.max(0, flow.index - 1);
    return flowPrompt();
  }

  function flowEdit(stepId) {
    const at = flowSteps().findIndex((s) => s.id === stepId);
    if (at < 0) return flowSummary();
    flow.index = at;
    flow.editReturn = true;
    flow.pendingText = false;
    return flowPrompt();
  }

  function finishFlow() {
    const reply = flowSummary();
    flow = null;
    return reply;
  }

  // ---- the one entry point for typed text ----

  function answer(message) {
    const text = String(message || '').trim();
    if (!text) return greeting();
    lastMessage = text;

    if (flow) {
      // The summary is showing: a typed question starts a fresh answer instead.
      if (flow.index >= flowSteps().length) flow = null;
      else return flowAnswer(text);
    }

    // 1. Exact chip text.
    const exact = entryByQuestion(text);
    if (exact) return entryReply(exact);

    // 2. Small talk.
    const small = smallTalkFor(text);
    if (small) {
      return {
        text: small.answer,
        chips: CONTENT.routes.map((r) => ({ label: r.label, kind: 'route', route: r.id })),
        handover: false
      };
    }

    // 3. Price intent: a price word plus a brand, model or category word.
    const norm = expand(text);
    const toks = tokens(text);
    const categoryHit = Object.keys(CATEGORY_WORDS).some((k) => toks.indexOf(k) >= 0);
    const brandHit = BRANDS.some((b) => toks.indexOf(b) >= 0);
    const found = findListings(text, products);
    if (PRICE_WORDS.test(norm) && (brandHit || categoryHit || found.listings.length)) {
      const priced = priceReply(text, products);
      if (priced) {
        if (priced.startFlow) {
          const started = startFlow(priced.startFlow, priced.flowPreset || {}, { skipIntro: true });
          return Object.assign({}, started, { text: priced.text + ' ' + started.text });
        }
        return afterHours(priced);
      }
    }

    // 4. Grade B and grade C: no price, ever, so run the enquiry capture.
    if (CHEAPER_INTENT.test(norm)) {
      return entryReply(entryById('cheaper'));
    }

    // 5. Stock intent. Never looked up.
    if (STOCK_INTENT.test(norm) && !/\bdo you have a\b/.test(norm)) {
      return entryReply(entryById('stock'));
    }

    // 6. Offer intent.
    if (OFFER_INTENT.test(norm)) return entryReply(entryById('offer'));

    // 7. Keyword score.
    const scored = keywordAnswer(text);
    if (scored) return entryReply(scored);

    // 8. Handover.
    return afterHours({
      text: CONTENT.unknownAnswer,
      chips: [{ label: CONTENT.startOver, kind: 'startover' }],
      handover: true,
      waText: unknownTemplate(text)
    });
  }

  function chip(chipObj) {
    const c = chipObj || {};
    if (c.kind === 'startover') {
      flow = null;
      return greeting();
    }
    if (c.kind === 'route') return routeReply(c.route);
    if (c.kind === 'flow') return startFlow(c.flow, {});
    if (c.kind === 'entry') {
      const entry = entryById(c.entryId) || entryByQuestion(c.label);
      if (entry) return entryReply(entry);
      return answer(c.label);
    }
    if (c.kind === 'back') return flowBack();
    if (c.kind === 'edit') return flowEdit(c.stepId);
    if (c.kind === 'option' || c.kind === 'toggle') {
      if (flow) return flowAnswer(c.value);
      return answer(c.label);
    }
    if (c.kind === 'text') return answer(c.label);
    if (c.kind === 'wa') {
      return afterHours({
        text: CONTENT.personTap,
        chips: [{ label: CONTENT.startOver, kind: 'startover' }],
        handover: true,
        waText: c.waText,
        waLabel: c.label || null
      });
    }
    return answer(c.label);
  }

  function submit() {
    if (!flow) return null;
    const reply = finishFlow();
    return reply;
  }

  return {
    greeting,
    send: answer,
    chip,
    submit,
    startOver: () => {
      flow = null;
      return greeting();
    },
    get flow() {
      return flow;
    },
    flowAnswer,
    flowBack,
    flowEdit,
    flowSummary,
    products
  };
}
