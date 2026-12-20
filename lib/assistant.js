// TheTechMart assistant: scripted answers. No model, no API, no key, no cost.
//
// Every answer below is wording the owner has approved, or a fact read from the
// live catalogue. Nothing here is generated: the same question gets the same
// answer, and a question that is not covered goes to WhatsApp with the customer's
// own words attached.
//
// Two rules are enforced by the code, not just written down: a price comes only
// from the catalogue row, and availability is never promised.

const NAME = 'TheTechMart assistant'; // placeholder until the owner picks the name

const WA = process.env.CHAT_HANDOVER_NUMBER || '27716623565';
const WA_DISPLAY = '071 662 3565';

const HANDOVER_LINE =
  'I am passing this to our sales agent now, and he will take it from here. You can carry on with him on WhatsApp on this same number.';

const money = (n) => 'R' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

const AUTHENTICITY =
  'Genuine devices, pre-owned and fully tested. Any part replaced is disclosed before you pay.';

const ENTRIES = [
  {
    id: 'what-is',
    question: 'What does TheTechMart sell?',
    answer:
      'TheTechMart sells pre-owned phones, laptops, tablets, consoles and watches, each tested before it lists. Everything currently available is on the site with its price, and the condition is on the card and the page.',
    keywords: ['what do you sell', 'what is thetechmart', 'about', 'who are you', 'store', 'shop', 'second hand', 'pre-owned', 'preowned', 'used', 'range', 'catalogue', 'catalog'],
    related: ['condition', 'delivery', 'warranty']
  },
  {
    id: 'condition',
    question: 'What condition are the devices in?',
    answer:
      'Every device at the website price is grade A: pre-owned, tested before it lists, with the condition on the card and the page. Grades B and C are available by WhatsApp inquiry, where our sales agent quotes against a real unit. To do that he needs three things from you: which model, the minimum battery you will accept, and the condition you expect.',
    keywords: ['condition', 'grade', 'grade a', 'grade b', 'grade c', 'quality', 'scratch', 'scratches', 'cheaper', 'cheaper one', 'lower price', 'less expensive', 'budget', 'second hand', 'used', 'cosmetic'],
    related: ['battery', 'warranty', 'authenticity']
  },
  {
    id: 'battery',
    question: 'What is the battery health?',
    answer:
      'The site does not publish battery health, so I will not guess at a number. Our sales agent can check the exact unit for you on WhatsApp.',
    keywords: ['battery', 'battery health', 'cycle', 'cycles', 'battery percentage', 'mah'],
    related: ['condition', 'warranty'],
    handover: true
  },
  {
    id: 'authenticity',
    question: 'Is it original?',
    answer: AUTHENTICITY,
    keywords: ['original', 'genuine', 'authentic', 'clone', 'fake', 'copy', 'refurbished', 'refurb', 'real', 'knock off'],
    related: ['warranty', 'condition']
  },
  {
    id: 'tested',
    question: 'Is the device tested?',
    answer:
      'Every device is tested before it lists, and anything replaced is disclosed before you pay. The condition is on the card and the page, and the warranty covers faults after you buy.',
    keywords: ['tested', 'test', 'testing', 'checked', 'inspection', 'inspected', 'quality check'],
    related: ['warranty', 'authenticity']
  },
  {
    id: 'warranty',
    question: 'Is there a warranty?',
    answer:
      'Yes. Standard-price devices carry a 3-month repair or replacement warranty. Devices on a December deal price are negotiated, and those carry a 21-day replacement warranty. If something goes wrong, send a photo or video on WhatsApp and you get a reference number and an estimated resolution. Most issues are sorted in about 7 days, and none of that takes away your statutory rights.',
    keywords: ['warranty', 'guarantee', 'guaranteed', 'broken', 'faulty', 'fault', 'repair', 'replace', 'replacement', 'problems', 'stopped working', '3 month', 'three month', '21 day', '21 days'],
    related: ['payment', 'talk-to-person']
  },
  {
    id: 'faulty',
    question: 'The device is faulty, what now?',
    answer:
      'Send a photo or a short video of the problem to our sales agent on WhatsApp on ' + WA_DISPLAY + '. You get a reference number and an estimated resolution, and most issues are sorted in about 7 days. If it is inside the warranty that is a repair or a replacement, and it does not take away your statutory rights.',
    keywords: ['faulty', 'not working', 'does not work', 'stopped working', 'broken', 'dead', 'defective', 'problem with', 'issue with', 'complaint', 'complain'],
    related: ['warranty', 'talk-to-person'],
    handover: true
  },
  {
    id: 'delivery',
    question: 'How does delivery work?',
    answer:
      'We deliver nationwide with The Courier Guy, usually in about 2 days. The exact delivery cost is confirmed at checkout, so I will not quote a figure here. If you would rather collect, that is free at North Riding / Kya Sands and the exact spot comes through on WhatsApp.',
    keywords: ['delivery', 'deliver', 'courier', 'shipping', 'ship', 'post', 'send', 'send it', 'to my area', 'polokwane', 'durban', 'cape town', 'pretoria', 'johannesburg', 'how long', 'nationwide', 'door'],
    related: ['collection', 'payment', 'warranty']
  },
  {
    id: 'collection',
    question: 'Can I collect it?',
    answer:
      'Yes. Collection is free at North Riding / Kya Sands in Johannesburg, and the exact spot and a time come through on WhatsApp once you have paid.',
    keywords: ['collect', 'collection', 'pickup', 'pick up', 'fetch', 'come through', 'come to you', 'where are you', 'address', 'north riding', 'kya sands', 'sandton', 'jhb'],
    related: ['delivery', 'payment']
  },
  {
    id: 'meetup',
    question: 'Can I see the device before I pay?',
    answer:
      'Yes. Meetups run on Saturdays and Sundays only, and need two days notice so we can get the device to our sales agent. There is a R200 deposit to book it: that comes off the price when you buy, it can move to another device if you change your mind, and it is not refunded as cash. If you would rather skip the deposit, collection at North Riding / Kya Sands is free.',
    keywords: ['meet', 'meetup', 'meet up', 'see it', 'see the phone', 'view', 'before i pay', 'in person', 'deposit', 'r200', 'weekend', 'saturday', 'sunday'],
    related: ['collection', 'warranty']
  },
  {
    id: 'payment',
    question: 'How do I pay?',
    answer:
      'You can pay on the site by card through Yoco, or by EFT. Cash is only for collection or a meetup, never for courier delivery. A sale is final once payment clears.',
    keywords: ['pay', 'payment', 'card', 'eft', 'cash', 'yoco', 'how do i pay', 'pay online', 'payment link', 'deposit', 'cash on delivery', 'pay on delivery'],
    related: ['delivery', 'warranty']
  },
  {
    id: 'order',
    question: 'How do I order?',
    answer:
      'Pick the device on the site, add it to the cart and pay by card or EFT. If something blocks you, our sales agent can take it from there on WhatsApp.',
    keywords: ['order', 'buy', 'checkout', 'cart', 'how do i buy', 'purchase', 'place an order'],
    related: ['payment', 'delivery']
  },
  {
    id: 'stock',
    question: 'Is it in stock?',
    answer:
      'Availability is confirmed on WhatsApp before you pay, because the stock figure on the site is not live. Our sales agent checks the actual unit for you on ' + WA_DISPLAY + '.',
    keywords: ['stock', 'in stock', 'available', 'availability', 'sold out', 'how many', 'left', 'still have', 'do you have stock', 'do you have any', 'can i buy now', 'order now', 'ready'],
    related: ['talk-to-person', 'delivery'],
    handover: true
  },
  {
    id: 'trade-in',
    question: 'Do you take trade-ins?',
    answer:
      'Yes. Send the device through the Sell / Trade-in form on the site with a few photos. For a grade A device the offer usually sits R1 000 to R1 500 under what we sell that model for, and less for B and C. Our sales agent confirms the exact offer once he has seen the photos.',
    keywords: ['trade in', 'trade-in', 'tradein', 'sell my', 'sell you my', 'sell a phone', 'trade', 'trades', 'buy my', 'swap', 'part exchange', 'give you my'],
    related: ['condition', 'talk-to-person'],
    link: { label: 'Sell or trade in', href: '/sell' }
  },
  {
    id: 'bidding',
    question: 'How does the daily bidding work?',
    answer:
      'Two to six devices go up every day, announced at 8AM. Bids run from 8AM to 5PM in the WhatsApp group, each at least R50 higher than the last, and the highest bid at 5PM wins. A winner pays online by 10PM the same day; if they do not, the next-highest bidder gets it. A bid win carries a one-month replacement warranty. Delivery or collection, with no delivery figure named.',
    keywords: ['bid', 'bidding', 'auction', 'auctions', '5pm', '8am', 'whatsapp group', 'highest bid', 'daily', 'bid win'],
    related: ['talk-to-person', 'warranty'],
    handover: true
  },
  {
    id: 'offers',
    question: 'Can I make an offer?',
    answer:
      'Every price on the site is open to an offer, so it is worth putting to our sales agent. I cannot accept or counter one myself, and an offer becomes a sale only when he accepts it and payment clears.',
    keywords: ['offer', 'negotiate', 'negotiation', 'discount', 'do it for less', 'lower the price', 'best price', 'deal on', 'cheaper price', 'knock off', 'cash price'],
    related: ['condition', 'talk-to-person'],
    handover: true
  },
  {
    id: 'consoles',
    question: 'Can I buy a console?',
    answer:
      'Consoles are pre-order only. The price on the site is the price, but buying starts on WhatsApp so our sales agent can confirm the order with you.',
    keywords: ['console', 'playstation', 'ps5', 'ps4', 'xbox', 'switch', 'nintendo', 'pre-order', 'preorder', 'pre order'],
    related: ['payment', 'talk-to-person'],
    handover: true
  },
  {
    id: 'hours',
    question: 'When are you open?',
    answer:
      'I answer any time. A person replies on WhatsApp Monday to Friday 8:00 to 18:00, Saturday 9:00 to 17:00 and Sunday 9:00 to 15:00.',
    keywords: ['hours', 'open', 'closed', 'opening', 'closing', 'trading hours', 'what time', 'today', 'tonight', 'weekend', 'public holiday'],
    related: ['talk-to-person']
  },
  {
    id: 'referral',
    question: 'Is there a referral reward?',
    answer:
      'Yes. Referrals earn up to R300, paid about 48 hours after the sale is confirmed, depending on the discount.',
    keywords: ['refer', 'referral', 'refer a friend', 'recommend', 'commission', 'r300', 'affiliate'],
    related: ['talk-to-person']
  },
  {
    id: 'change-mind',
    question: 'What if I change my mind?',
    answer:
      'Talk to our sales agent before you pay and he will help you. I cannot promise a refund or an exchange from here, so it is best to ask him on WhatsApp on ' + WA_DISPLAY + '.',
    keywords: ['change my mind', 'changed my mind', 'refund', 'money back', 'cancel', 'cancellation', 'return it', 'returns', 'exchange', 'send it back'],
    related: ['warranty', 'talk-to-person'],
    handover: true
  },
  {
    id: 'instalments',
    question: 'Can I pay it off?',
    answer:
      'I cannot set up instalments or credit from here. Our sales agent can tell you what is possible on WhatsApp on ' + WA_DISPLAY + '.',
    keywords: ['instalment', 'installment', 'instalments', 'installments', 'pay off', 'layby', 'lay bye', 'credit', 'finance', 'payment plan', 'monthly', 'deposit plan'],
    related: ['payment', 'talk-to-person'],
    handover: true
  },
  {
    id: 'late-order',
    question: 'Where is my order?',
    answer:
      'I am sorry. I cannot see orders, payments or tracking from here, so I will not guess about your parcel. Our sales agent will pick this up on WhatsApp on ' + WA_DISPLAY + ' and come back to you with a straight answer. If you have the order number or the payment confirmation, send it with the handover.',
    keywords: ['where is my order', 'still not here', 'not arrived', 'has not arrived', 'tracking', 'track my', 'late', 'scam', 'paid on', 'paid last', 'i paid', 'no delivery', 'waiting for my'],
    related: ['talk-to-person'],
    handover: true
  },
  {
    id: 'talk-to-person',
    question: 'How do I talk to a person?',
    answer:
      'WhatsApp us on ' + WA_DISPLAY + '. That is the same number this chat hands over to, and our sales agent picks it up there. You can also call it during trading hours.',
    keywords: ['person', 'human', 'agent', 'someone', 'whatsapp', 'call', 'phone number', 'contact', 'talk', 'speak', 'real person', 'support'],
    related: ['hours'],
    handover: true
  }
];

// The four chips on the bubble, and what each one does.
const CHIP_ACTIONS = {
  'find a phone': { action: 'find' },
  'sell or trade in': { entry: 'trade-in' },
  'delivery, warranty and payment': { entry: 'delivery' },
  'talk to a person': { entry: 'talk-to-person' }
};

const GREETING =
  'Hi! I can answer questions about prices, delivery, warranty, trade-ins and bidding. What are you after?';

const STOPWORDS = ['a', 'an', 'the', 'i', 'my', 'me', 'is', 'it', 'to', 'do', 'does', 'of', 'on', 'in', 'for', 'and', 'or', 'can', 'you', 'we', 'be', 'are', 'how', 'what', 'when', 'why', 'there', 'this', 'that', 'with', 'if', 'so', 'hi', 'hello', 'please', 'get'];

const byId = (id) => ENTRIES.find((e) => e.id === id);
const byQuestion = (text) => ENTRIES.find((e) => e.question.toLowerCase() === String(text || '').toLowerCase());

function normalise(text) {
  return (
    ' ' +
    String(text || '')
      .toLowerCase()
      .replace(/[\u2019']/g, '')
      .replace(/[^a-z0-9%\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim() +
    ' '
  );
}

function words(text) {
  return normalise(text).trim().split(' ').filter(Boolean);
}

// Same scoring as the Lungiza assistant: a phrase beats a word, a word beats a
// prefix, and nothing wins on a single weak hit.
function scoreEntry(entry, padded, toks) {
  let score = 0;
  for (const raw of entry.keywords) {
    const kw = normalise(raw).trim();
    if (!kw) continue;
    if (kw.indexOf(' ') >= 0) {
      // Only the phrase itself counts. Scoring loose word overlap made "do you
      // sell fridges" match "sell you", which is worse than not answering.
      if (padded.indexOf(' ' + kw + ' ') >= 0) score += 3;
    } else if (toks.indexOf(kw) >= 0) {
      score += STOPWORDS.indexOf(kw) >= 0 ? 0.5 : 2;
    } else if (kw.length >= 5) {
      if (toks.some((t) => t.length >= 4 && (t.indexOf(kw) === 0 || kw.indexOf(t) === 0))) score += 1;
    }
  }
  return score;
}

function bestEntry(message) {
  const padded = normalise(message);
  const toks = words(message);
  let best = null;
  let bestScore = 0;
  for (const entry of ENTRIES) {
    const score = scoreEntry(entry, padded, toks);
    if (score > bestScore) {
      best = entry;
      bestScore = score;
    }
  }
  return bestScore >= 2 ? best : null;
}

function chipsFor(entry) {
  if (!entry || !Array.isArray(entry.related)) return [];
  return entry.related
    .map((id) => byId(id))
    .filter(Boolean)
    .map((e) => e.question)
    .slice(0, 3);
}

function shape(entry) {
  return {
    reply: entry.answer,
    handover: Boolean(entry.handover),
    quickReplies: chipsFor(entry),
    id: entry.id,
    link: entry.link || null
  };
}

// ---- catalogue ----

function modelKey(p) {
  return normalise(String(p.model || '')).trim();
}

function storageMatch(p, wanted) {
  if (!wanted) return true;
  return normalise(p.storage).indexOf(wanted) >= 0;
}

function storageInMessage(message) {
  const m = normalise(message).match(/\b(\d{2,4})\s?(gb|tb)\b/);
  return m ? m[1] + m[2] : null;
}

function catalogueMatch(message, products) {
  const padded = normalise(message);
  const want = storageInMessage(message);
  const hits = [];
  for (const p of products || []) {
    const key = modelKey(p);
    if (!key) continue;
    if (padded.indexOf(' ' + key + ' ') >= 0 || padded.indexOf(' ' + key + '$') >= 0) {
      const brand = normalise(p.brand || '').trim();
      const brandHit = brand && padded.indexOf(' ' + brand + ' ') >= 0 ? 1 : 0;
      hits.push({ p, keyLen: key.length, brandHit });
    }
  }
  if (!hits.length) return null;
  // The longest model name that matches wins: "iPhone 15 Pro Max" beats "iPhone 15".
  const longest = Math.max(...hits.map((h) => h.keyLen));
  const top = hits.filter((h) => h.keyLen === longest);
  const anyBrand = top.some((h) => h.brandHit);
  const sameModel = top.filter((h) => (anyBrand ? h.brandHit : true)).map((h) => h.p);
  const filtered = want ? sameModel.filter((p) => storageMatch(p, want)) : sameModel;
  return { model: sameModel, storages: filtered, want };
}

function warrantyLine(p) {
  return p.deal || p.bn
    ? 'it is on a December deal price, so it carries a 21-day replacement warranty instead of the usual 3 months'
    : 'it carries a 3-month repair or replacement warranty';
}

function priceAnswer(hit) {
  const { model, storages, want } = hit;
  const name = model[0].brand + ' ' + model[0].model;

  if (want && storages.length === 0) {
    const available = model.map((p) => p.storage + ' at ' + money(p.price));
    return {
      reply:
        'The site does not list the ' + name + ' in ' + want.toUpperCase() + '. What it lists is ' + list(available) +
        '. Our sales agent can check whether another storage is coming in.',
      handover: true,
      quickReplies: ['Talk to a person']
    };
  }

  if (storages.length === 1) {
    const p = storages[0];
    if (String(p.category || '') === 'Consoles') {
      return {
        reply:
          'The ' + name + ' ' + p.storage + ' is ' + money(p.price) +
          '. Consoles are pre-order only, so buying starts on WhatsApp where our sales agent confirms the order with you.',
        handover: true,
        quickReplies: ['How do I pay?', 'Talk to a person']
      };
    }
    return {
      reply:
        'The ' + name + ' ' + p.storage + ' is ' + money(p.price) + '. It is a pre-owned Grade A unit, tested before it lists, and ' +
        warrantyLine(p) + '. Delivery is nationwide with The Courier Guy and the exact cost is confirmed at checkout.',
      handover: false,
      quickReplies: ['Do you have a cheaper one?', 'How does delivery work?', 'Can I see it before I pay?']
    };
  }

  if (storages.length > 1) {
    const options = storages.slice(0, 4).map((p) => p.storage + ' at ' + money(p.price));
    return {
      reply:
        'The site lists the ' + name + ' in ' + list(options) + ', all pre-owned Grade A with ' +
        (storages[0].deal || storages[0].bn ? 'a 21-day replacement warranty' : 'a 3-month repair or replacement warranty') +
        '. Which one were you looking at?',
      handover: false,
      quickReplies: storages.slice(0, 3).map((p) => name + ' ' + p.storage)
    };
  }

  return null;
}

function list(items) {
  if (items.length <= 1) return items.join('');
  return items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
}

const STOCK_WORDS = /\b(stock|in stock|available|availability|sold out|left|how many)\b/;
const CHEAPER_WORDS = /\b(cheaper|lower price|less expensive|budget)\b/;
const OFFER_WORDS = /\b(offer|negotiate|discount|do it for less|lower the price|best price|cash price)\b/;

// The one entry point. Never throws, never invents: an unknown question is a
// handover with the customer's own words attached.
function answer(message, products) {
  const text = String(message || '').trim();
  if (!text) return { reply: GREETING, handover: false, quickReplies: [] };

  // A chip sends its own question text, so those resolve exactly.
  const chip = CHIP_ACTIONS[text.toLowerCase()];
  if (chip) {
    if (chip.action === 'find') {
      return {
        reply: 'Sure. Tell me the device and the storage, for example iPhone 15 128GB or Galaxy S24 256GB.',
        handover: false,
        quickReplies: examples(products),
        id: 'find'
      };
    }
    const entry = byId(chip.entry);
    if (entry) return shape(entry);
  }

  const asked = byQuestion(text);
  if (asked) return shape(asked);

  // A question about how something works beats a price question that happens to
  // name a device: "is the iPhone 13 in stock" is a stock question, not a price one.
  const entry = bestEntry(text);
  if (entry) return shape(entry);

  const hit = catalogueMatch(text, products);
  if (hit) {
    const priced = priceAnswer(hit);
    if (priced) return priced;
  }

  return {
    reply:
      'I do not have an answer for that one yet. Our sales agent can help you on WhatsApp on ' + WA_DISPLAY + '.',
    handover: true,
    quickReplies: ['How does delivery work?', 'Is there a warranty?', 'Talk to a person'],
    id: 'unanswered'
  };
}

function examples(products) {
  const picks = [];
  const seen = new Set();
  for (const p of products || []) {
    const key = p.brand + ' ' + p.model;
    if (seen.has(key)) continue;
    seen.add(key);
    picks.push(p.model + ' ' + p.storage);
    if (picks.length === 3) break;
  }
  return picks;
}

module.exports = { answer, ENTRIES, GREETING, HANDOVER_LINE, NAME, WA, WA_DISPLAY, catalogueMatch, bestEntry, priceAnswer };
