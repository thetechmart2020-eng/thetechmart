// Tumi's words. This is the only place text lives: answers, chip labels, greetings,
// small talk, capture prompts and the WhatsApp templates. The engine reads from here
// and adds no wording of its own.
//
// Rules this file must keep (checked by tests/tumi-scan.js):
//   no em dashes, no "The Tech Mart" or "Techmart", no rand figure next to delivery,
//   no supplier, cost price or margin, no stock phrase (in stock, left, available now).
//
// Grades (owner correction, 21 December 2026): only grade A is quotable, and grade A
// means the price shown on the website. Grade B and grade C are WhatsApp enquiry only
// with no published price anywhere. There is no Fair grade in this business.

export const CONTENT = {
  name: 'Tumi',
  site: 'TheTechMart',
  whatsapp: { number: '27716623565', display: '071 662 3565' },

  // Opening hours in Africa/Johannesburg, 24 hour clock. Index 0 is Sunday.
  hours: [
    { open: 9, close: 15 },
    { open: 8, close: 18 },
    { open: 8, close: 18 },
    { open: 8, close: 18 },
    { open: 8, close: 18 },
    { open: 8, close: 18 },
    { open: 9, close: 17 }
  ],

  closedLine:
    "We're closed right now and open again {next}. Send your message on WhatsApp and we'll reply then.",

  // Greetings by time of day, in Africa/Johannesburg time.
  greetings: {
    morning: 'Good morning',
    afternoon: 'Good afternoon',
    evening: 'Good evening'
  },
  firstVisit: [
    '{greeting}! I am Tumi from TheTechMart. What are you after today?',
    '{greeting}, I am Tumi. Welcome to TheTechMart. How can I help?',
    '{greeting}! Tumi here, TheTechMart assistant. What can I help you with?'
  ],
  returning: [
    '{greeting}, welcome back! It is Tumi. What are you after this time?',
    '{greeting}! Good to see you again. What can I help with today?',
    '{greeting}, Tumi here again. Looking for something new?'
  ],

  // The four routes, their opening line and the chips under it.
  routes: [
    {
      id: 'buy',
      label: 'Buying',
      line: 'Lekker. Ask me about a model, or pick a question.',
      chips: ['price_help', 'laptops', 'grades', 'cheaper', 'warranty', 'delivery', 'payment', 'meetup', 'bidding']
    },
    {
      id: 'sell',
      label: 'Selling',
      line: 'Nice. I will ask a few quick questions about your device, then you send it to us for evaluation.',
      chips: ['flow:sell', 'sell_how', 'person']
    },
    {
      id: 'trade',
      label: 'Trading in',
      line: 'Sharp. Tell me about the device you are trading in and we will take it from there.',
      chips: ['flow:tradein', 'trade_how', 'person']
    },
    {
      id: 'order',
      label: 'Help with an order',
      line: 'No stress. What is going on with your order?',
      chips: ['late_order', 'faulty', 'change_mind', 'person']
    }
  ],

  startOver: 'Start over',
  startLabel: 'Start',
  none: 'None',
  unknownAnswer: "I don't have an answer for that one, and I'd rather not guess. Ask us on WhatsApp and a person will help.",
  personTap: 'Sure. Tap below and you will chat to the team on WhatsApp.',
  placeholders: { ask: 'Ask about a device or price', answer: 'Type your answer' },
  validation: {
    empty: 'I need an answer for this one, or tap {startOver} to start again.',
    percent: 'Please give a battery health between 1 and 100, like 85%.',
    phone: 'Please give a South African number, like 082 123 4567.'
  },
  askOnWhatsApp: 'Ask on WhatsApp',
  back: 'Back',
  continueLabel: 'Continue',
  edit: 'Edit',

  // Small talk, checked before keyword matching.
  smallTalk: [
    {
      id: 'hello',
      words: ['hi', 'hello', 'hey', 'howzit', 'sawubona', 'molo', 'dumela', 'heita', 'good morning', 'good afternoon', 'good evening', 'yo'],
      answer: 'Hey! I am Tumi from TheTechMart. Are you buying, selling, trading in, or after help with an order?'
    },
    {
      id: 'how_are_you',
      words: ['how are you', 'howzit going', 'how are you doing', 'hope you are well'],
      answer: 'I am good, thanks for asking! What can I help you with?'
    },
    {
      id: 'thanks',
      words: ['thanks', 'thank you', 'dankie', 'ngiyabonga', 'shot', 'cheers'],
      answer: 'Pleasure! Anything else I can help with?'
    },
    {
      id: 'who',
      words: ['who are you', 'what are you', 'what can you do', 'your name', 'are you human', 'are you a real person', 'are you a person', 'are you a bot', 'is this a bot', 'is this a real person', 'are you ai'],
      answer: 'I am Tumi, TheTechMart assistant. I can help with prices, grades, warranty, delivery, meetups, payment, trade-ins and bidding.'
    },
    {
      id: 'bye',
      words: ['bye', 'ok', 'okay', 'cool', 'sharp', 'later', 'thanks bye'],
      answer: 'Sharp! I am here if you need anything else.'
    }
  ],

  // The answers. `audience` is which route shows it as a chip: buy, sell, trade,
  // order or all. `handover` true means the Ask on WhatsApp button follows, and only
  // those answers get the after-hours line.
  entries: [
    {
      id: 'price_help',
      question: 'How much is a phone?',
      answer: 'Tell me the model and storage, like iPhone 13 128GB, and I will give you the website price.',
      keywords: ['how much is a phone', 'phone price', 'price of a phone', 'check a price', 'price check'],
      audience: 'buy',
      related: ['models', 'grades', 'delivery'],
      handover: false
    },
    {
      id: 'models',
      question: 'Which models do you have?',
      answer: 'We sell pre-owned and new iPhones and Samsungs, plus laptops and consoles. Every listed model and price is in the shop on this page. Tell me a model and I will check its price.',
      keywords: ['which models', 'what models', 'do you have iphones', 'what phones', 'stock list', 'range', 'which phones', 'brands'],
      audience: 'buy',
      related: ['price_help', 'laptops', 'consoles'],
      handover: false
    },
    {
      id: 'laptops',
      question: 'Laptops',
      answer: 'We sell laptops too. Tell me the one you like and I will give you the website price. You can make a pre-order enquiry on WhatsApp for more details.',
      keywords: ['laptop', 'laptops', 'notebook', 'macbook', 'windows laptop', 'computer'],
      audience: 'buy',
      related: ['consoles', 'delivery', 'person'],
      handover: true,
      prefill: "Hi TheTechMart, I'd like to make a pre-order enquiry for a laptop. Please send me more details."
    },
    {
      id: 'grades',
      question: 'What do the grades mean?',
      answer: 'Grade A devices show their price on the website. Grade B and grade C are by WhatsApp enquiry only, with no published price. We confirm the exact grade, condition and battery health on WhatsApp before you pay.',
      keywords: ['grades', 'grade', 'grade a', 'grade b', 'grade c', 'what does grade', 'condition', 'what condition', 'quality'],
      audience: 'buy',
      related: ['cheaper', 'battery', 'authentic'],
      handover: false
    },
    {
      id: 'cheaper',
      question: 'Can I get a cheaper one?',
      answer: 'Grade B and grade C devices are by WhatsApp enquiry only, so I will take a few details and the team will come back to you with options.',
      keywords: ['cheaper', 'cheaper one', 'cheapest', 'lower price', 'less expensive', 'budget', 'grade b', 'grade c', 'second hand', 'used', 'scratched one', 'dented', 'budget phone'],
      audience: 'buy',
      related: ['grades', 'battery', 'person'],
      handover: true,
      flow: 'enquiry'
    },
    {
      id: 'battery',
      question: 'What is the battery health?',
      answer: 'Battery health varies from device to device. Ask us on WhatsApp about the one you like and we will tell you before you pay.',
      keywords: ['battery', 'battery health', 'battery life', 'cycle count', 'cycles'],
      audience: 'buy',
      related: ['grades', 'warranty'],
      handover: true
    },
    {
      id: 'authentic',
      question: 'Are your phones genuine?',
      answer: 'Genuine devices, pre-owned and fully tested. Any part replaced is disclosed before you pay.',
      keywords: ['genuine', 'authentic', 'original', 'fake', 'clone', 'refurbished', 'refurb', 'is it real', 'knock off', 'real phone'],
      audience: 'buy',
      related: ['warranty', 'grades'],
      handover: false
    },
    {
      id: 'stock',
      question: 'Can I buy it today?',
      answer: 'I cannot confirm stock from here. Availability is confirmed on WhatsApp before you pay, so nobody pays for something we cannot send.',
      keywords: ['stock', 'do you have', 'any left', 'still have', 'sold out', 'can i buy today', 'buy it now', 'available'],
      audience: 'buy',
      related: ['delivery', 'person'],
      handover: true
    },
    {
      id: 'warranty',
      question: 'What warranty do I get?',
      answer: 'Standard-price devices carry 3 months repair or replacement. Devices on a deal or a negotiated price carry 21 days.',
      keywords: ['warranty', 'guarantee', 'guaranteed', 'cover', 'what if it breaks', 'replacement', 'repair'],
      audience: 'all',
      related: ['faulty', 'payment'],
      handover: false
    },
    {
      id: 'faulty',
      question: 'My device has a problem',
      answer: 'Sorry about that. Send us a photo or video of the problem on WhatsApp. You will get a reference number and an estimated resolution, and most issues are sorted in about 7 days. None of this takes away your statutory rights.',
      keywords: ['broken', 'faulty', 'problem', 'not working', 'does not work', 'stopped working', 'issue', 'cracked', 'defect', 'dead', 'screen broken'],
      audience: 'order',
      related: ['warranty', 'person'],
      handover: true
    },
    {
      id: 'delivery',
      question: 'How much is delivery?',
      answer: 'We deliver nationwide with The Courier Guy. The exact cost is confirmed at checkout.',
      keywords: ['delivery', 'deliver', 'courier', 'shipping', 'ship', 'send', 'postage', 'courier guy', 'how much is delivery', 'delivery fee'],
      audience: 'buy',
      related: ['delivery_time', 'collection', 'payment'],
      handover: false
    },
    {
      id: 'delivery_time',
      question: 'When will it arrive?',
      answer: 'We send with The Courier Guy once your order is confirmed. For a timeline on your order, ask us on WhatsApp.',
      keywords: ['when will it arrive', 'how long does delivery take', 'how long', 'when do i get it', 'arrive', 'tracking', 'eta', 'delivery time'],
      audience: 'buy',
      related: ['delivery', 'late_order'],
      handover: true
    },
    {
      id: 'collection',
      question: 'Can I collect?',
      answer: 'Yes, collection is offered. Ask us on WhatsApp to arrange it.',
      keywords: ['collect', 'collection', 'pick up', 'pickup', 'fetch', 'come to you', 'where can i get it'],
      audience: 'buy',
      related: ['delivery', 'meetup'],
      handover: true
    },
    {
      id: 'meetup',
      question: 'Can we meet up?',
      answer: 'We do meetups. Book at least two days ahead. There is a R200 fee, and it becomes a deposit when you buy.',
      keywords: ['meet', 'meetup', 'meet up', 'see the phone', 'in person', 'view it', 'come see', 'meet you'],
      audience: 'buy',
      related: ['collection', 'delivery'],
      handover: false
    },
    {
      id: 'payment',
      question: 'How can I pay?',
      answer: 'EFT, card at checkout, or cash on collection. We do not take cash on delivery.',
      keywords: ['pay', 'payment', 'eft', 'card', 'cash', 'yoco', 'how do i pay', 'pay online', 'bank transfer'],
      audience: 'buy',
      related: ['instalments', 'delivery'],
      handover: false
    },
    {
      id: 'instalments',
      question: 'Can I pay in instalments?',
      answer: 'You can pay by EFT, card at checkout, or cash on collection. For anything else, like paying over time, ask us on WhatsApp.',
      keywords: ['instalment', 'installment', 'instalments', 'pay off', 'layby', 'lay bye', 'credit', 'finance', 'payment plan', 'monthly', 'pay in parts'],
      audience: 'buy',
      related: ['payment', 'person'],
      handover: true
    },
    {
      id: 'offer',
      question: 'Can I make an offer?',
      answer: 'You are welcome to make an offer. Offers are handled on WhatsApp, so send it there and the team will reply.',
      keywords: ['offer', 'negotiate', 'negotiation', 'best price', 'can you do better', 'lower the price', 'do it for less', 'knock off', 'cash price', 'make an offer'],
      audience: 'buy',
      related: ['discount', 'person'],
      handover: true,
      prefill: "Hi TheTechMart, I'd like to make an offer on "
    },
    {
      id: 'discount',
      question: 'Any discounts?',
      answer: 'Deals show on the site with their price. For anything else, chat to us on WhatsApp.',
      keywords: ['discount', 'discounts', 'special', 'promo', 'promotion', 'deal', 'deals', 'sale'],
      audience: 'buy',
      related: ['offer', 'bidding'],
      handover: true
    },
    {
      id: 'consoles',
      question: 'Do you sell consoles?',
      answer: 'We do. Consoles are pre-order only, so we confirm your order on WhatsApp. Tell me the console and I will give you the website price.',
      keywords: ['console', 'consoles', 'playstation', 'ps4', 'ps5', 'xbox', 'nintendo', 'switch', 'gaming'],
      audience: 'buy',
      related: ['laptops', 'delivery'],
      handover: false
    },
    {
      id: 'bidding',
      question: 'How does bidding work?',
      answer: 'We run a daily WhatsApp bidding group with 2 to 6 devices a day. Bids close at 5pm. The group link is on the site.',
      keywords: ['bidding', 'bid', 'bids', 'auction', 'auctions', 'daily bid', '5pm', 'whatsapp group'],
      audience: 'buy',
      related: ['offer', 'person'],
      handover: false
    },
    {
      id: 'referral',
      question: 'How do referrals work?',
      answer: 'Refer a buyer and earn up to R300 per referral, depending on the price of the phone. Get your link on the Referral page.',
      keywords: ['referral', 'refer', 'refer a friend', 'recommend', 'commission', 'r300'],
      audience: 'all',
      related: ['person'],
      handover: false,
      link: { label: 'Referral page', href: '/refer' }
    },
    {
      id: 'sell_how',
      question: 'How does selling work?',
      answer: 'Tell me about your device, I will write it up, and you send it to us on WhatsApp for evaluation. We confirm the figure after we evaluate it.',
      keywords: ['how does selling work', 'sell my phone', 'sell my device', 'selling', 'i want to sell', 'sell to you'],
      audience: 'sell',
      related: ['flow:sell', 'trade_value', 'person'],
      handover: false
    },
    {
      id: 'trade_how',
      question: 'How does trade-in work?',
      answer: 'Tell me about the device you are trading in, I will write it up, and you send it to us on WhatsApp. We confirm the trade-in figure after evaluation.',
      keywords: ['how does trade in work', 'trade in', 'trade-in', 'tradein', 'swap', 'part exchange', 'trading in'],
      audience: 'trade',
      related: ['flow:tradein', 'trade_value', 'person'],
      handover: false
    },
    {
      id: 'trade_value',
      question: 'What will I get for my phone?',
      answer: 'I cannot give a figure here. We confirm it after we evaluate the device. Want to start? It takes about a minute.',
      keywords: ['what will i get', 'how much will i get', 'trade in value', 'trade in price', 'sell value', 'how much for my', 'value of my', 'what is my phone worth', 'worth'],
      audience: 'all',
      related: ['flow:tradein', 'person'],
      handover: false
    },
    {
      id: 'change_mind',
      question: 'I changed my mind',
      answer: 'No stress. Message us on WhatsApp with your order details and we will talk you through your options. Your statutory rights still apply.',
      keywords: ['changed my mind', 'change my mind', 'cancel', 'cancellation', 'refund', 'return', 'returns', 'send it back', 'exchange'],
      audience: 'order',
      related: ['person', 'warranty'],
      handover: true
    },
    {
      id: 'late_order',
      question: 'My order is late',
      answer: 'Sorry it is taking long. Send us your name and order details on WhatsApp and we will check where it is.',
      keywords: ['late', 'still not here', 'not arrived', 'has not arrived', 'where is my order', 'order is late', 'no delivery', 'waiting for my order', 'i paid'],
      audience: 'order',
      related: ['delivery_time', 'person'],
      handover: true
    },
    {
      id: 'person',
      question: 'Talk to a person',
      answer: 'Sure. Tap below and you will chat to the team on WhatsApp.',
      keywords: ['person', 'human', 'agent', 'someone', 'whatsapp', 'call', 'phone number', 'contact', 'speak to someone', 'talk to a person'],
      audience: 'all',
      related: ['hours'],
      handover: true
    },
    {
      id: 'hours',
      question: 'When are you open?',
      answer: 'Monday to Friday 8am to 6pm, Saturday 9am to 5pm, Sunday 9am to 3pm.',
      keywords: ['hours', 'open', 'closed', 'opening times', 'trading hours', 'what time', 'when are you open'],
      audience: 'all',
      related: ['person'],
      handover: false
    }
  ],

  // Price answers are built from these three lines, in this order, so one wording
  // change fixes every price answer.
  priceLines: {
    price: 'The {model} {storage} is {price}, {grade}, with a {warranty}.',
    laptop: 'You can make a pre-order enquiry on WhatsApp for more details.',
    console: 'Consoles are pre-order only, so we confirm your order on WhatsApp.',
    confirmPhone: 'The exact grade, condition and battery health are confirmed on WhatsApp before you pay, along with availability.',
    confirmConsole: 'The exact grade, condition and availability are confirmed on WhatsApp before you pay.'
  },

  warranty: {
    standard: '3-month repair or replacement warranty',
    deal: '21-day warranty'
  },

  // Which catalogue condition values can be quoted. Anything not listed here counts
  // as enquiry, so a new grade value can never leak a price by accident.
  quotable: { good: true, 'like new': true, new: true, fair: false },
  // The grade word used in a price answer, per catalogue condition value.
  gradeWord: { good: 'grade A', 'like new': 'grade A', new: 'new and sealed', fair: 'grade A' },

  priceAnswers: {
    severalStorages: 'We list the {model} in {storages}. From {lowest} for the {cheapest}. Which storage do you want?',
    storageNotListed: 'I do not see the {model} in {storage} on the site right now. We list it in {storages}. Want us to check for {storage} on WhatsApp?',
    storageNotListedPrefill: 'Hi TheTechMart, do you have the {model} in {storage}?',
    notInCatalogue: 'I cannot find the {typed} on the site, and I do not want to guess a price. Ask us on WhatsApp and we will check for you.',
    brandOrCategory: 'We list {what} from {lowest} to {highest}. Which model are you after?',
    severalVersions: 'We list a few versions of the {model}. Which one do you mean?',
    notQuotable: 'That one is not in our grade A range. Grade B and grade C are by WhatsApp enquiry only, so I will take a few details and the team will come back to you with options.',
    viewIt: 'View it',
    preOrder: 'Pre-order enquiry',
    preOrderPrefill: "Hi TheTechMart, I'd like to make a pre-order enquiry for the {model} ({storage}) listed at {price}. Please send me more details.",
    unlistedModelPrefill: 'Hi TheTechMart, do you have the {typed}?'
  },

  // Capture flows. Each flow is a list of steps; the runner asks them in order, shows
  // a summary with Edit on each line, and fills the flow's WhatsApp template.
  captures: {
    enquiry: {
      id: 'enquiry',
      intro: 'Grade B and grade C devices are by WhatsApp enquiry only. Three quick questions and I will write it up for you.',
      steps: [
        { id: 'model', prompt: 'Which model are you after?', type: 'text', summary: 'Model', prefillFrom: 'model' },
        { id: 'battery', prompt: 'What is the lowest battery health you would accept? For example 80%.', type: 'text', validate: 'percent', summary: 'Lowest battery health I would accept', when: 'hasBattery' },
        { id: 'condition', prompt: 'What condition do you expect? For example light scratches are fine, or no marks on the screen.', type: 'text', summary: 'Condition I expect' }
      ],
      outro: 'Thanks. Send this to us on WhatsApp and the team will check what we have and come back to you with options.',
      done: 'Done. Send the message in WhatsApp and the team will reply.',
      template: 'enquiry'
    },
    tradein: {
      id: 'tradein',
      intro: 'A few quick questions about the device and I will write it up for you. It takes about a minute.',
      steps: [
        { id: 'device', prompt: 'What device is it? For example iPhone 12 Pro or Galaxy S21.', type: 'text', summary: 'Device' },
        { id: 'storage', prompt: 'How much storage?', type: 'chips', options: ['64GB', '128GB', '256GB', '512GB', '1TB', 'Not sure'], summary: 'Storage' },
        { id: 'condition', prompt: 'What condition is it in?', type: 'chips', options: ['Like new', 'Good, light marks', 'Fair, visible wear', 'Cracked or damaged'], summary: 'Condition', thenOptionalText: { prompt: 'Anything to add about the condition?', summary: 'Condition details' } },
        { id: 'battery', prompt: 'What is the battery health? You will find it in Settings, Battery, Battery Health.', type: 'text', validate: 'percent', summary: 'Battery health', when: 'iphone' },
        { id: 'accessories', prompt: 'What comes with it?', type: 'multichips', options: ['Box', 'Charger', 'Cable', 'Nothing else'], summary: 'Accessories' },
        { id: 'repairs', prompt: 'Any repairs or replaced parts?', type: 'chips', options: ['None', 'Yes'], summary: 'Repairs or replaced parts', thenOptionalText: { prompt: 'Tell me what was repaired or replaced.', summary: 'Repairs' } },
        { id: 'name', prompt: 'What is your name?', type: 'text', summary: 'Name' },
        { id: 'number', prompt: 'And your WhatsApp number?', type: 'text', validate: 'phone', summary: 'Number' }
      ],
      outro: 'Check the details below, then send it to us on WhatsApp for evaluation.',
      done: 'Done. Send the message in WhatsApp and the team will reply.',
      template: 'tradein'
    },
    sell: {
      id: 'sell',
      intro: 'A few quick questions about the device and I will write it up for you. It takes about a minute.',
      steps: 'tradein',
      outro: 'Check the details below, then send it to us on WhatsApp for evaluation.',
      done: 'Done. Send the message in WhatsApp and the team will reply.',
      template: 'sell'
    }
  },

  captureLabels: {
    submit: 'Submit for evaluation',
    submitEnquiry: 'Send on WhatsApp',
    disclaimer: 'We confirm the figure after we evaluate your device. Nothing is agreed until then.',
    stepOf: 'Step {n} of {total}'
  },

  // WhatsApp templates. {name} values come from the capture answers.
  templates: {
    tradein:
      "Hi TheTechMart, I'd like to trade in my device. Please evaluate it.\n\n" +
      'Device: {device}\n' +
      'Storage: {storage}\n' +
      'Condition: {condition}\n' +
      'Battery health: {battery}\n' +
      'Accessories: {accessories}\n' +
      'Repairs or replaced parts: {repairs}\n\n' +
      'Name: {name}\n' +
      'Number: {number}\n\n' +
      'Sent from Tumi on thetechmart.co.za',
    sell:
      "Hi TheTechMart, I'd like to sell my device. Please evaluate it.\n\n" +
      'Device: {device}\n' +
      'Storage: {storage}\n' +
      'Condition: {condition}\n' +
      'Battery health: {battery}\n' +
      'Accessories: {accessories}\n' +
      'Repairs or replaced parts: {repairs}\n\n' +
      'Name: {name}\n' +
      'Number: {number}\n\n' +
      'Sent from Tumi on thetechmart.co.za',
    enquiry:
      "Hi TheTechMart, I'm interested in a grade B or grade C device.\n\n" +
      'Model: {model}\n' +
      'Lowest battery health I would accept: {battery}\n' +
      'Condition I expect: {condition}\n\n' +
      'Please let me know what you have.',
    unknown: 'Hi TheTechMart, I asked Tumi on your website: "{question}" Please can someone help me?',
    other: 'Hi TheTechMart, I need help with: "{question}"'
  }
};
