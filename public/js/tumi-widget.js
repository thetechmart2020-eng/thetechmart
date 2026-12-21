// Tumi panel: the chat bubble on thetechmart.co.za. It renders what the engine
// returns and nothing else. The only network call is the product catalogue the shop
// page already loads.
import { CONTENT } from './tumi-content.js';
import { createTumi, waLink } from './tumi-engine.js';

(function () {
  var root = document.getElementById('ttmChat');
  if (!root) return;

  var log = root.querySelector('[data-ttm-log]');
  var form = root.querySelector('[data-ttm-form]');
  var input = root.querySelector('[data-ttm-input]');
  var sendBtn = root.querySelector('[data-ttm-send]');
  var openBtn = root.querySelector('[data-ttm-open]');
  var closeBtn = root.querySelector('[data-ttm-close]');
  var humanBtn = root.querySelector('[data-ttm-human]');
  var startBtn = root.querySelector('[data-ttm-start]');

  var SEEN_KEY = 'tumi_seen';
  var seen = false;
  try {
    seen = window.localStorage.getItem(SEEN_KEY) === '1';
  } catch (e) {
    seen = false;
  }

  var products = [];
  var loaded = false;
  var tumi = createTumi({ products: products, seen: seen });
  var multi = null; // {options: [], picked: []}

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function scrollDown() {
    log.scrollTop = log.scrollHeight;
  }

  function addMessage(role, text) {
    var n = el('div', 'ttm-chat__msg ttm-chat__msg--' + role, text);
    log.appendChild(n);
    scrollDown();
    return n;
  }

  function remember() {
    try {
      window.localStorage.setItem(SEEN_KEY, '1');
    } catch (e) {
      /* private mode: the greeting just stays on the first visit set */
    }
  }

  function clearChips() {
    var rows = log.querySelectorAll('.ttm-chat__chips, .ttm-chat__summary, .ttm-chat__cta');
    for (var i = 0; i < rows.length; i++) rows[i].remove();
  }

  function chipRow(items) {
    if (!items || !items.length) return;
    var wrap = el('div', 'ttm-chat__chips');
    items.forEach(function (item) {
      var node;
      if (item.kind === 'link') {
        node = el('a', 'ttm-chat__chip', item.label + ' \u2192');
        node.href = item.href;
      } else if (item.kind === 'toggle') {
        node = el('button', 'ttm-chat__chip ttm-chat__chip--toggle', item.label);
        node.type = 'button';
        node.addEventListener('click', function () {
          if (!multi) return;
          var at = multi.picked.indexOf(item.value);
          if (at >= 0) multi.picked.splice(at, 1);
          else multi.picked.push(item.value);
          node.setAttribute('aria-pressed', at >= 0 ? 'false' : 'true');
        });
        wrap.appendChild(node);
        return;
      } else {
        node = el('button', 'ttm-chat__chip', item.label);
        node.type = 'button';
        node.addEventListener('click', function () {
          clearChips();
          addMessage('user', item.label);
          render(tumi.chip(item));
        });
      }
      wrap.appendChild(node);
    });
    if (multi) {
      var go = el('button', 'ttm-chat__chip ttm-chat__chip--go', CONTENT.continueLabel);
      go.type = 'button';
      go.addEventListener('click', function () {
        var picked = multi.picked.slice();
        multi = null;
        clearChips();
        addMessage('user', picked.length ? picked.join(', ') : 'Nothing else');
        render(tumi.flowAnswer(picked));
      });
      wrap.appendChild(go);
    }
    log.appendChild(wrap);
    scrollDown();
  }

  function summaryCard(summary) {
    var card = el('div', 'ttm-chat__summary');
    summary.rows.forEach(function (row) {
      var line = el('div', 'ttm-chat__summary-row');
      line.appendChild(el('span', 'ttm-chat__summary-label', row.label));
      line.appendChild(el('span', 'ttm-chat__summary-value', row.value));
      var edit = el('button', 'ttm-chat__edit', CONTENT.edit);
      edit.type = 'button';
      edit.addEventListener('click', function () {
        clearChips();
        render(tumi.flowEdit(row.stepId));
      });
      line.appendChild(edit);
      card.appendChild(line);
    });
    log.appendChild(card);
    scrollDown();
  }

  function waButton(label, text, after) {
    var a = el('a', 'ttm-chat__cta', label);
    a.href = waLink(text);
    a.target = '_blank';
    a.rel = 'noopener';
    a.addEventListener('click', function () {
      if (after) addMessage('bot', after);
    });
    log.appendChild(a);
    scrollDown();
  }

  function render(reply) {
    if (!reply) return;
    multi = null;

    if (reply.progress) addMessage('note', reply.progress);
    if (reply.text) addMessage('bot', reply.text);
    if (reply.note) addMessage('note', reply.note);

    if (reply.summary) summaryCard(reply.summary);

    if (reply.input && reply.input.type === 'multichips') {
      multi = { options: reply.input.options.slice(), picked: [] };
    }

    if (reply.submit) {
      var submit = el('button', 'ttm-chat__cta ttm-chat__cta--button', reply.submit.label);
      submit.type = 'button';
      submit.setAttribute('data-wa', waLink(reply.submit.waText));
      submit.addEventListener('click', function () {
        var text = reply.submit.waText;
        tumi.submit();
        clearChips();
        var done = CONTENT.captures[reply.summary ? reply.summary.flow : 'tradein'];
        window.open(waLink(text), '_blank', 'noopener');
        addMessage('bot', (done && done.done) || 'Done.');
      });
      log.appendChild(submit);
      scrollDown();
    }

    if (reply.handover && reply.waText) waButton(reply.waLabel || CONTENT.askOnWhatsApp, reply.waText);

    if (reply.link) {
      var l = el('a', 'ttm-chat__cta ttm-chat__cta--link', reply.link.label + ' \u2192');
      l.href = reply.link.href;
      log.appendChild(l);
      scrollDown();
    }

    if (reply.chips) chipRow(reply.chips);

    if (reply.input && reply.input.type === 'text') {
      input.placeholder = CONTENT.placeholders.answer;
    } else if (!reply.submit) {
      input.placeholder = CONTENT.placeholders.ask;
    }
    scrollDown();
  }

  function loadProducts(done) {
    if (loaded) return done();
    fetch('/api/products')
      .then(function (r) {
        if (!r.ok) throw new Error('http ' + r.status);
        return r.json();
      })
      .then(function (list) {
        products = Array.isArray(list) ? list : [];
        tumi = createTumi({ products: products, seen: seen });
        loaded = true;
        done();
      })
      .catch(function () {
        loaded = true;
        done();
      });
  }

  var started = false;

  function open() {
    root.setAttribute('data-open', 'true');
    sessionStorage.setItem('ttmChatOpen', '1');
    if (!started) {
      started = true;
      loadProducts(function () {
        render(tumi.greeting());
        remember();
      });
    }
  }

  function close() {
    root.setAttribute('data-open', 'false');
    sessionStorage.setItem('ttmChatOpen', '0');
    openBtn.focus();
  }

  function send(text) {
    var value = String(text || '').trim();
    if (!value) return;
    clearChips();
    addMessage('user', value);
    input.value = '';
    render(tumi.send(value.slice(0, 600)));
  }

  openBtn.addEventListener('click', open);
  closeBtn.addEventListener('click', close);
  if (humanBtn) {
    humanBtn.addEventListener('click', function () {
      clearChips();
      addMessage('user', entryLabel('person'));
      render(tumi.chip({ kind: 'entry', entryId: 'person' }));
    });
  }
  if (startBtn) {
    startBtn.addEventListener('click', function () {
      clearChips();
      render(tumi.startOver());
    });
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    send(input.value);
  });

  function entryLabel(id) {
    var found = CONTENT.entries.filter(function (e) {
      return e.id === id;
    })[0];
    return found ? found.question : id;
  }

  root.setAttribute('data-open', 'false');
  if (sessionStorage.getItem('ttmChatOpen') === '1') open();
})();
