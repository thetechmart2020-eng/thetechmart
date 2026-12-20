/* TheTechMart assistant widget.
 * Talks to POST /api/chat. The site is the only source of truth: the server builds the
 * answer from the live catalogue and the rules in lib/chat.js. Nothing is stored in the
 * browser beyond the session id, and every message is saved server-side in Supabase.
 */
(function () {
  'use strict';

  var root = document.getElementById('ttmChat');
  if (!root) return;

  var log = root.querySelector('[data-ttm-log]');
  var form = root.querySelector('[data-ttm-form]');
  var input = root.querySelector('[data-ttm-input]');
  var sendBtn = root.querySelector('[data-ttm-send]');
  var openBtn = root.querySelector('[data-ttm-open]');
  var closeBtn = root.querySelector('[data-ttm-close]');
  var humanBtn = root.querySelector('[data-ttm-human]');

  var WA_NUMBER = root.getAttribute('data-wa') || '27716623565';
  var CHIPS = (root.getAttribute('data-chips') || 'Find a phone|Sell or trade in|Delivery, warranty and payment|Talk to a person')
    .split('|').map(function (s) { return s.trim(); }).filter(Boolean);

  var sessionId = sessionStorage.getItem('ttmChatSession');
  if (!sessionId) {
    sessionId = (window.crypto && crypto.randomUUID) ? crypto.randomUUID()
      : 's-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
    sessionStorage.setItem('ttmChatSession', sessionId);
  }

  var handedOver = false;
  var started = false;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  function scrollDown() { log.scrollTop = log.scrollHeight; }

  function addMessage(role, text) {
    var n = el('div', 'ttm-chat__msg ttm-chat__msg--' + role, text);
    log.appendChild(n);
    scrollDown();
    return n;
  }

  function addChips(items) {
    var wrap = el('div', 'ttm-chat__chips');
    items.forEach(function (label) {
      var b = el('button', 'ttm-chat__chip', label);
      b.type = 'button';
      b.addEventListener('click', function () {
        if (label.toLowerCase().indexOf('thulani') > -1) { handOver(''); return; }
        wrap.remove();
        send(label);
      });
      wrap.appendChild(b);
    });
    log.appendChild(wrap);
    scrollDown();
  }

  function whatsappUrl(summary) {
    var text = 'Hi TheTechMart' + (summary ? ', ' + summary : '') + ' (from the website chat)';
    return 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(text);
  }

  function handOver(summary) {
    if (handedOver) return;
    handedOver = true;
    addMessage('note', 'Our sales agent has this. He will reply on WhatsApp.');
    var a = el('a', 'ttm-chat__cta', 'Continue on WhatsApp');
    a.href = whatsappUrl(summary);
    a.target = '_blank';
    a.rel = 'noopener';
    log.appendChild(a);
    input.disabled = true;
    sendBtn.disabled = true;
    input.placeholder = 'This chat is with our sales agent now';
    scrollDown();
    fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: sessionId, handover: true, summary: summary || '' })
    }).catch(function () {});
  }

  function send(text) {
    if (handedOver || !text) return;
    addMessage('user', text);
    input.value = '';
    var typing = el('div', 'ttm-chat__typing', 'Typing…');
    log.appendChild(typing);
    scrollDown();
    sendBtn.disabled = true;

    fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: sessionId, message: text, page: location.pathname })
    }).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      return r.json();
    }).then(function (data) {
      typing.remove();
      addMessage('bot', data.reply);
      if (data.link && data.link.href) {
        var la = el('a', 'ttm-chat__cta', data.link.label + ' \u2192');
        la.href = data.link.href;
        log.appendChild(la);
        scrollDown();
      }
      if (data.handover) handOver(data.summary || '');
      else if (data.quickReplies && data.quickReplies.length) addChips(data.quickReplies);
    }).catch(function () {
      typing.remove();
      addMessage('bot', 'I could not reach the shop just now. WhatsApp us on 071 662 3565 and we will pick it up there.');
      handOver('');
    }).then(function () {
      if (!handedOver) sendBtn.disabled = false;
      input.focus();
    });
  }

  function open() {
    root.setAttribute('data-open', 'true');
    sessionStorage.setItem('ttmChatOpen', '1');
    if (!started) {
      started = true;
      addMessage('bot', root.getAttribute('data-greeting') ||
        "Hi, I'm Tumi, TheTechMart's assistant. I can help with prices, delivery, warranty, trade-ins and bidding. What do you need?");
      addChips(CHIPS);
      fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: sessionId, open: true, page: location.pathname })
      }).catch(function () {});
    }
    setTimeout(function () { input.focus(); }, 60);
  }

  function close() {
    root.setAttribute('data-open', 'false');
    sessionStorage.setItem('ttmChatOpen', '0');
    openBtn.focus();
  }

  openBtn.addEventListener('click', open);
  closeBtn.addEventListener('click', close);
  humanBtn.addEventListener('click', function () { handOver(''); });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    send(input.value.trim().slice(0, 600));
  });

  root.setAttribute('data-open', 'false');
  if (sessionStorage.getItem('ttmChatOpen') === '1') open();
})();
