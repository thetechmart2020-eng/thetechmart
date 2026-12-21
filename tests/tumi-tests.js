// Tumi: the acceptance checks from the build framework (section 12), run at engine
// level so they are fast and repeatable. Run before deploy:
//
//   node tests/tumi-tests.js /path/to/products.json
//
// products.json is the catalogue the site serves at /api/products. The checks are the
// same ones the browser test repeats on the live site.

const path = require('path');
const fs = require('fs');

const PRODUCTS_PATH = process.argv[2] || path.join(__dirname, 'products.json');

let CONTENT;
let ENGINE;

const results = [];
function check(name, pass, detail) {
  results.push({ name, pass: Boolean(pass), detail: detail == null ? '' : String(detail).slice(0, 200) });
}

function containsAll(text, needles) {
  return needles.every((n) => String(text || '').indexOf(n) >= 0);
}

function containsNone(text, needles) {
  return needles.every((n) => String(text || '').toLowerCase().indexOf(String(n).toLowerCase()) < 0);
}

function decodeLink(href) {
  const at = String(href || '').indexOf('?text=');
  if (at < 0) return null;
  return decodeURIComponent(String(href).slice(at + 7));
}

// The clock is pinned so the after-hours checks do not depend on when this runs.
const OPEN_TIME = new Date('2026-12-21T09:00:00+02:00'); // Monday, 9am in Johannesburg
const CLOSED_TIME = new Date('2026-12-21T20:00:00+02:00'); // Monday, 8pm in Johannesburg

function session(products, when) {
  return ENGINE.createTumi({ products, now: () => when || OPEN_TIME, seen: false, random: () => 0 });
}

async function main() {
  CONTENT = (await import('../public/js/tumi-content.js')).CONTENT;
  ENGINE = await import('../public/js/tumi-engine.js');

  const products = JSON.parse(fs.readFileSync(PRODUCTS_PATH, 'utf8'));
  const priceOf = (model, storage) => {
    const p = products.find((x) => x.model === model && ENGINE.storageKey(x.storage) === ENGINE.storageKey(storage));
    return p ? ENGINE.formatPrice(p.price) : null;
  };

  // ---------- 1. price for a listed model ----------
  {
    const t = session(products);
    const r = t.send('how much is the iPhone 13 128GB');
    const price = priceOf('iPhone 13', '128GB');
    check(
      '1 price for a listed model',
      containsAll(r.text, [price, 'grade A', '21-day warranty', 'confirmed on WhatsApp before you pay']) &&
        containsNone(r.text, ['in stock', 'left', 'available now']) &&
        r.handover === false,
      r.text
    );
  }

  // ---------- 2. price for an unlisted storage ----------
  {
    const t = session(products);
    const r = t.send('how much is the iPhone 13 1TB');
    check(
      '2 unlisted storage gets no price',
      containsAll(r.text, ['1TB', '128GB', '256GB']) &&
        containsNone(r.text, ['R' + '0']) &&
        r.handover === true &&
        !/\b1TB\b[^.]{0,30}R\s?\d/.test(r.text),
      r.text
    );
  }

  // ---------- 3. grade B and C enquiry, end to end ----------
  {
    const t = session(products);
    const first = t.send('do you have a cheaper S22');
    const asked = [first.text];
    t.send('Samsung Galaxy S22');
    const second = t.send('80%');
    asked.push(second.text);
    const third = t.send('Light scratches are fine, screen must be clean');
    asked.push(third.text);
    const summary = third;
    const wa = decodeLink(ENGINE.waLink(summary.submit && summary.submit.waText));
    check(
      '3 grade B and C enquiry runs three questions, no price',
      first.kind === 'capture' &&
        asked.length === 3 &&
        containsNone(asked.join(' '), ['R' + '0', 'R' + '1', 'R' + '2', 'R' + '3', 'R' + '4', 'R' + '5', 'R' + '6', 'R' + '7', 'R' + '8', 'R' + '9']) &&
        summary.kind === 'summary' &&
        containsAll(wa, ['grade B or grade C', 'Model: Samsung Galaxy S22', 'Lowest battery health I would accept: 80%', 'Condition I expect: Light scratches are fine']),
      wa
    );
  }

  // ---------- 4. stock question ----------
  {
    const t = session(products);
    const r = t.send('is the S23 in stock');
    check(
      '4 stock answer, no count and no promise',
      containsAll(r.text, ['cannot confirm stock', 'confirmed on WhatsApp before you pay']) &&
        containsNone(r.text, ['in stock', ' left', 'available now', 'yes']) &&
        r.handover === true,
      r.text
    );
  }

  // ---------- 5. delivery ----------
  {
    const t = session(products);
    const r = t.send('how much is delivery');
    check(
      '5 delivery names the courier, no figure',
      containsAll(r.text, ['The Courier Guy', 'confirmed at checkout']) && !/R\s?\d/.test(r.text),
      r.text
    );
  }

  // ---------- 6. warranty ----------
  {
    const t = session(products);
    const r = t.send('what warranty do I get');
    check(
      '6 warranty: 3 months, 21 days on deals',
      containsAll(r.text, ['3 months repair or replacement', '21 days']) && !/R\s?\d/.test(r.text),
      r.text
    );
  }

  // ---------- 7. trade-in capture, end to end ----------
  {
    const t = session(products);
    const route = t.chip({ kind: 'route', route: 'trade' });
    const start = t.chip({ kind: 'flow', flow: 'tradein' });
    const steps = [start];
    steps.push(t.send('iPhone 13')); // device
    steps.push(t.chip({ kind: 'option', value: '128GB' })); // storage
    steps.push(t.chip({ kind: 'option', value: 'Good, light marks' })); // condition
    steps.push(t.send('light scratches on the back')); // condition details
    steps.push(t.send('86%')); // battery
    steps.push(t.flowAnswer(['Box', 'Charger', 'Cable'])); // accessories
    steps.push(t.chip({ kind: 'option', value: 'Yes' })); // repairs
    steps.push(t.send('Screen replaced in 2025')); // repairs detail
    steps.push(t.send('Sipho')); // name
    const summary = t.send('082 123 4567'); // number
    const wa = decodeLink(ENGINE.waLink(summary.submit && summary.submit.waText));
    const noValue = containsNone(
      steps.map((s) => s.text || '').join(' '),
      ['R' + '0', 'R' + '1', 'R' + '2', 'R' + '3', 'R' + '4', 'R' + '5', 'R' + '6', 'R' + '7', 'R' + '8', 'R' + '9']
    );
    check(
      '7 trade-in capture, summary and WhatsApp draft',
      route.chips.some((c) => c.kind === 'flow') &&
        summary.kind === 'summary' &&
        summary.summary.rows.length === 8 &&
        containsAll(summary.note || '', ['Nothing is agreed until then']) &&
        containsAll(wa, [
          "I'd like to trade in my device",
          'Device: iPhone 13',
          'Storage: 128GB',
          'Condition: Good, light marks, light scratches on the back',
          'Battery health: 86%',
          'Accessories: Box, Charger, Cable',
          'Repairs or replaced parts: Screen replaced in 2025',
          'Name: Sipho',
          'Number: 082 123 4567',
          'Sent from Tumi on thetechmart.co.za'
        ]) &&
        noValue,
      wa
    );
  }

  // ---------- 8. unknown question ----------
  {
    const t = session(products);
    const r = t.send('do you fix laptops');
    const wa = decodeLink(ENGINE.waLink(r.waText));
    check(
      '8 unknown question hands over with the customer words',
      r.handover === true && containsAll(wa, ['do you fix laptops', 'Please can someone help me']),
      wa
    );
  }

  // ---------- 9. after-hours line ----------
  {
    const open = session(products, OPEN_TIME);
    const closed = session(products, CLOSED_TIME);
    const openWarranty = open.send('what warranty do I get');
    const closedWarranty = closed.send('what warranty do I get');
    const closedHandover = closed.send('is the S23 in stock');
    const closedPrice = closed.send('how much is the iPhone 13 128GB');
    const closedDelivery = closed.send('how much is delivery');
    const closedUnknown = closed.send('do you fix laptops');
    check(
      '9 after-hours line only on handovers',
      containsNone(openWarranty.text, ["We're closed"]) &&
        containsNone(closedWarranty.text, ["We're closed"]) &&
        containsNone(closedPrice.text, ["We're closed"]) &&
        containsNone(closedDelivery.text, ["We're closed"]) &&
        containsAll(closedHandover.text, ["We're closed right now and open again tomorrow at 8am"]) &&
        containsAll(closedUnknown.text, ["We're closed right now"]),
      closedHandover.text
    );
  }

  // ---------- 10. laptop price ----------
  {
    const t = session(products);
    const r = t.send('price of the MacBook Air M1');
    const price = priceOf('MacBook Air 13-inch (M1)', '256GB');
    const preOrder = r.chips.find((c) => c.kind === 'wa');
    const wa = decodeLink(ENGINE.waLink(preOrder && preOrder.waText));
    check(
      '10 laptop price, pre-order line and template',
      containsAll(r.text, [price, 'pre-order enquiry on WhatsApp', 'confirmed on WhatsApp before you pay']) &&
        preOrder.label === 'Pre-order enquiry' &&
        containsAll(wa, ['pre-order enquiry', 'MacBook Air 13-inch (M1)', price]),
      r.text + ' | ' + wa
    );
  }

  // ---------- 11. grade A listing versus a listing that is not grade A ----------
  {
    const t = session(products);
    const gradeA = t.send('how much is the iPhone 15 128GB');
    const notQuotable = t.send('how much is the Wii U');
    const fairRow = products.find((p) => !ENGINE.isQuotable(p));
    check(
      '11 grade A quoted, non grade A sent to the enquiry',
      containsAll(gradeA.text, ['grade A', 'confirmed on WhatsApp before you pay']) &&
        !/R\s?\d/.test(notQuotable.text) &&
        notQuotable.kind === 'capture' &&
        containsAll(notQuotable.text.toLowerCase(), ['grade b and grade c are by whatsapp enquiry only']) &&
        Boolean(fairRow),
      notQuotable.text
    );
  }

  // ---------- the grade map, one test per catalogue value ----------
  {
    const values = [...new Set(products.map((p) => ENGINE.normalise(p.condition)))];
    const mapped = values.filter((v) => Object.prototype.hasOwnProperty.call(CONTENT.quotable, v));
    check(
      'grade map covers every catalogue value',
      mapped.length === values.length,
      values.filter((v) => mapped.indexOf(v) < 0).join(', ')
    );
    const wrong = products.filter((p) => {
      const v = ENGINE.normalise(p.condition);
      const expected = v !== 'fair';
      return ENGINE.isQuotable(p) !== expected;
    });
    check('only grade A conditions are quotable', wrong.length === 0, wrong.map((p) => p.condition).join(', '));
    check('an unmapped grade counts as enquiry', ENGINE.isQuotable({ condition: 'Grade Z' }) === false);
  }

  // ---------- every entry answers to its own chip text ----------
  {
    const t = session(products);
    const broken = [];
    for (const entry of CONTENT.entries) {
      const r = t.send(entry.question);
      const wanted = entry.flow ? r.kind === 'capture' : String(r.text || '').indexOf(entry.answer) === 0;
      if (!wanted) broken.push(entry.id);
      t.startOver();
    }
    check('every entry answers to its own question', broken.length === 0, broken.join(', '));
  }

  // ---------- the hard-rule scan ----------
  {
    const strings = [];
    const walk = (value, where) => {
      if (typeof value === 'string') strings.push({ text: value, where });
      else if (Array.isArray(value)) value.forEach((v, i) => walk(v, where + '[' + i + ']'));
      else if (value && typeof value === 'object') {
        for (const key of Object.keys(value)) {
          if (key === 'keywords') continue; // customer words, never said by Tumi
          walk(value[key], where + '.' + key);
        }
      }
    };
    walk(CONTENT, 'content');
    const all = strings.map((s) => s.text).join('\n');

    const emDash = strings.filter((s) => s.text.indexOf('\u2014') >= 0);
    check('scan: no em dash', emDash.length === 0, emDash.map((s) => s.where).join(', '));

    const badSpelling = strings.filter((s) => /Tech Mart|Techmart|The Techmart|TECHMART/.test(s.text));
    check('scan: the business is spelled TheTechMart', badSpelling.length === 0, badSpelling.map((s) => s.where).join(', '));

    const randNearDelivery = strings.filter((s) => /R\s?\d[^.]{0,40}deliver|deliver[^.]{0,40}R\s?\d/i.test(s.text));
    check('scan: no rand figure next to delivery', randNearDelivery.length === 0, randNearDelivery.map((s) => s.where).join(', '));

    const costWords = strings.filter((s) => /\bsupplier\b|\bcost price\b|\bmargin\b/i.test(s.text));
    check('scan: no supplier, cost price or margin', costWords.length === 0, costWords.map((s) => s.where).join(', '));

    const stockWords = strings.filter((s) => /\bin stock\b|\bleft\b|\bavailable now\b|\bsold out\b/i.test(s.text));
    check('scan: no stock phrase', stockWords.length === 0, stockWords.map((s) => s.where).join(', '));

    check('scan: content is not empty', all.length > 2000);
  }

  // ---------- report ----------
  const width = Math.max(...results.map((r) => r.name.length)) + 2;
  console.log('\nTUMI ACCEPTANCE CHECKS (' + products.length + ' products)\n');
  for (const r of results) {
    console.log((r.pass ? 'ok   ' : 'FAIL ') + r.name.padEnd(width) + (r.pass ? '' : '<< ' + r.detail));
  }
  const failed = results.filter((r) => !r.pass);
  console.log('\n' + (failed.length ? failed.length + ' FAILED of ' + results.length : 'all ' + results.length + ' pass') + '\n');
  process.exit(failed.length ? 1 : 0);
}

main().catch((e) => {
  console.error('test run failed:', e && e.stack ? e.stack : e);
  process.exit(1);
});
