/* Retrosocial Webring — a Nostr-native curated webring in one script. MIT. https://humanjava.com
 *
 * EMBED (two lines in your footer):
 *   <div id="retrosocial-webring"
 *        data-host="<host-pubkey-hex>"
 *        data-ring="retrosocial-webring"
 *        data-site="https://your-site.com"></div>
 *   <script src="https://humanjavaenterprises.github.io/retrosocial.webring/webring.js" defer></script>
 *
 * The ring is a single addressable Nostr event (kind 30078, d = data-ring) signed by the host.
 * The widget reads it, finds your site, and renders prev / random / next plus a directory of up to 32
 * members (site + Nostr profile) and a private "Request to join" DM. Member data renders as inert text.
 * Styles are injected automatically. No backend, no dependencies.
 */
(function () {
  'use strict';

  var mount = document.getElementById('retrosocial-webring');
  if (!mount) return;

  var CONFIG = {
    host: mount.getAttribute('data-host') || '5189fd3b5dee360ec51bd89c319771e3fed345ae05f02e761883999717bb282b', // @vveerrgg
    ringId: mount.getAttribute('data-ring') || 'retrosocial-webring',
    site: mount.getAttribute('data-site') || (location.origin || ''),
    manage: mount.getAttribute('data-manage') || 'https://humanjavaenterprises.github.io/retrosocial.webring/manage.html',
    relays: (mount.getAttribute('data-relays') || 'wss://relay.damus.io,wss://nos.lol,wss://relay.primal.net').split(',').map(function (s) { return s.trim(); }).filter(Boolean)
  };

  function injectStyles() {
    if (document.getElementById('rsw-styles')) return;
    var css = ':root{--rsw-bg:#0e0f1a;--rsw-card:#161827;--rsw-line:rgba(255,255,255,0.14);--rsw-text:#f2f3f7;--rsw-mute:#9aa0b4;--rsw-accent:#22d3ee;}'
      + '.rsw-bar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:center;font:13px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;background:var(--rsw-card);border:1px solid var(--rsw-line);border-radius:12px;padding:10px 14px;}'
      + '.rsw-bar .rsw-name{color:var(--rsw-mute);margin-right:4px;}'
      + '.rsw-bar a,.rsw-bar button{color:var(--rsw-accent);background:none;border:none;cursor:pointer;font:inherit;text-decoration:none;padding:2px 4px;}'
      + '.rsw-bar a:hover,.rsw-bar button:hover{text-decoration:underline;}'
      + '.rsw-bar .rsw-sep{color:var(--rsw-line);}'
      + '.rsw-sheet-bg{position:fixed;inset:0;background:rgba(0,0,0,0.55);opacity:0;pointer-events:none;transition:opacity .18s;z-index:9998;}'
      + '.rsw-sheet-bg.open{opacity:1;pointer-events:auto;}'
      + '.rsw-sheet{position:fixed;left:0;right:0;bottom:0;max-height:80vh;overflow:auto;z-index:9999;background:var(--rsw-bg);color:var(--rsw-text);border-top:1px solid var(--rsw-line);border-radius:16px 16px 0 0;transform:translateY(100%);transition:transform .22s;padding:18px 18px 28px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;}'
      + '.rsw-sheet.open{transform:translateY(0);}'
      + '.rsw-sheet h2{margin:4px 0 2px;font-size:18px;color:var(--rsw-text);}'
      + '.rsw-sheet .rsw-close{float:right;color:var(--rsw-mute);background:none;border:none;font-size:22px;cursor:pointer;line-height:1;}'
      + '.rsw-sheet .rsw-wrap{max-width:620px;margin:0 auto;}'
      + '.rsw-member{border:1px solid var(--rsw-line);border-radius:10px;padding:10px 12px;margin:10px 0;}'
      + '.rsw-member .rsw-m-name{color:var(--rsw-text);font-weight:600;}'
      + '.rsw-member .rsw-m-links{font-size:13px;margin-top:4px;}'
      + '.rsw-member a{color:var(--rsw-accent);text-decoration:none;word-break:break-all;}'
      + '.rsw-member a:hover{text-decoration:underline;}'
      + '.rsw-join{border-top:1px solid var(--rsw-line);margin-top:16px;padding-top:16px;}'
      + '.rsw-join input{width:100%;box-sizing:border-box;background:#0c0d16;color:var(--rsw-text);border:1px solid var(--rsw-line);border-radius:8px;padding:9px;font:inherit;margin:8px 0;}'
      + '.rsw-join button.rsw-send{background:var(--rsw-accent);color:#06121a;border:none;border-radius:8px;padding:9px 16px;font:inherit;font-weight:600;cursor:pointer;}'
      + '.rsw-status{color:var(--rsw-mute);font-size:13px;}'
      + '.rsw-manage{display:inline-block;margin:2px 0 8px;color:var(--rsw-accent);font-size:13px;text-decoration:none;}'
      + '.rsw-manage:hover{text-decoration:underline;}'
      + '@media(max-width:480px){.rsw-bar{font-size:12px;padding:9px 10px;gap:7px;}.rsw-sheet{padding:16px 14px 26px;}.rsw-sheet h2{font-size:17px;}}';
    var s = document.createElement('style'); s.id = 'rsw-styles'; s.textContent = css; document.head.appendChild(s);
  }
  injectStyles();

  var members = [], ringName = 'Retrosocial Webring', idx = -1;

  function norm(u) { return String(u || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/+$/, ''); }
  function a(href, text) { var x = document.createElement('a'); x.href = href; x.textContent = text; x.rel = 'noopener'; return x; }
  function profileUrl(npub) { return npub ? ('https://njump.me/' + encodeURIComponent(npub)) : null; }

  function layout() {
    mount.textContent = '';
    var bar = document.createElement('div'); bar.className = 'rsw-bar';
    var name = document.createElement('span'); name.className = 'rsw-name'; name.textContent = '◈ ' + ringName; bar.appendChild(name);
    if (members.length) {
      var prev = idx >= 0 ? members[(idx - 1 + members.length) % members.length] : members[members.length - 1];
      var next = idx >= 0 ? members[(idx + 1) % members.length] : members[0];
      bar.appendChild(a(prev.url, '⟵ prev'));
      var s1 = document.createElement('span'); s1.className = 'rsw-sep'; s1.textContent = '·'; bar.appendChild(s1);
      var rnd = document.createElement('button'); rnd.textContent = '\u{1F500} random'; rnd.onclick = function () { var pool = members.filter(function (m, i) { return i !== idx; }); var t = pool[Math.floor(Math.random() * pool.length)] || members[0]; if (t) location.href = t.url; }; bar.appendChild(rnd);
      var s2 = document.createElement('span'); s2.className = 'rsw-sep'; s2.textContent = '·'; bar.appendChild(s2);
      bar.appendChild(a(next.url, 'next ⟶'));
      var s3 = document.createElement('span'); s3.className = 'rsw-sep'; s3.textContent = '·'; bar.appendChild(s3);
    }
    var ringBtn = document.createElement('button'); ringBtn.textContent = 'the ring ▴'; ringBtn.onclick = openSheet; bar.appendChild(ringBtn);
    mount.appendChild(bar);
  }

  var bg, sheet, statusEl;
  function buildSheet() {
    bg = document.createElement('div'); bg.className = 'rsw-sheet-bg'; bg.onclick = closeSheet;
    sheet = document.createElement('div'); sheet.className = 'rsw-sheet';
    document.body.appendChild(bg); document.body.appendChild(sheet);
  }
  function renderSheet() {
    sheet.textContent = '';
    var wrap = document.createElement('div'); wrap.className = 'rsw-wrap';
    var close = document.createElement('button'); close.className = 'rsw-close'; close.textContent = '×'; close.onclick = closeSheet; wrap.appendChild(close);
    var h = document.createElement('h2'); h.textContent = ringName; wrap.appendChild(h);
    var sub = document.createElement('p'); sub.className = 'rsw-status'; sub.textContent = members.length + (members.length === 1 ? ' site in the ring.' : ' sites in the ring. A curated circle.'); wrap.appendChild(sub);

    if (CONFIG.manage) { var mg = document.createElement('a'); mg.className = 'rsw-manage'; mg.href = CONFIG.manage; mg.target = '_blank'; mg.rel = 'noopener'; mg.textContent = '⚙ Host? Manage the ring →'; wrap.appendChild(mg); }

    members.forEach(function (m) {
      var row = document.createElement('div'); row.className = 'rsw-member';
      var nm = document.createElement('div'); nm.className = 'rsw-m-name'; nm.textContent = m.name || m.url; row.appendChild(nm);
      var links = document.createElement('div'); links.className = 'rsw-m-links';
      links.appendChild(a(m.url, String(m.url).replace(/^https?:\/\//, '')));
      var pu = profileUrl(m.npub);
      if (pu) { links.appendChild(document.createTextNode('  ·  ')); links.appendChild(a(pu, 'Nostr profile')); }
      row.appendChild(links);
      wrap.appendChild(row);
    });

    var join = document.createElement('div'); join.className = 'rsw-join';
    var jh = document.createElement('div'); jh.style.color = 'var(--rsw-text)'; jh.style.fontWeight = '600'; jh.textContent = 'Request to join'; join.appendChild(jh);
    var jp = document.createElement('p'); jp.className = 'rsw-status'; jp.textContent = 'Sign in with your Nostr key and send a private request to the ring host. If it is a fit, you get added.'; join.appendChild(jp);
    var input = document.createElement('input'); input.type = 'url'; input.placeholder = 'https://your-site.com'; join.appendChild(input);
    var sendRow = document.createElement('div');
    var send = document.createElement('button'); send.className = 'rsw-send'; send.textContent = 'Send join request →';
    statusEl = document.createElement('span'); statusEl.className = 'rsw-status'; statusEl.style.marginLeft = '10px';
    send.onclick = function () { requestJoin(input.value); };
    sendRow.appendChild(send); sendRow.appendChild(statusEl); join.appendChild(sendRow);
    wrap.appendChild(join);

    sheet.appendChild(wrap);
  }
  function openSheet() { renderSheet(); bg.classList.add('open'); sheet.classList.add('open'); }
  function closeSheet() { bg.classList.remove('open'); sheet.classList.remove('open'); }
  function say(t) { if (statusEl) statusEl.textContent = t; }

  function requestJoin(siteUrl) {
    siteUrl = String(siteUrl || '').trim();
    if (!/^https?:\/\//i.test(siteUrl)) { say('Enter your site URL (https://...).'); return; }
    if (!window.nostr || typeof window.nostr.signEvent !== 'function') { say('Need a Nostr signer (e.g. NostrKey).'); return; }
    say('Waiting for your signer…');
    Promise.resolve(window.nostr.getPublicKey()).then(function (pk) {
      var body = 'Retrosocial webring join request\nsite: ' + siteUrl + '\nnpub(hex): ' + pk;
      if (!(window.nostr.nip04 && window.nostr.nip04.encrypt)) throw new Error('no-nip04');
      return Promise.resolve(window.nostr.nip04.encrypt(CONFIG.host, body)).then(function (ciphertext) {
        return window.nostr.signEvent({ kind: 4, created_at: Math.floor(Date.now() / 1000), tags: [['p', CONFIG.host], ['t', 'retrosocial-webring-join']], content: ciphertext });
      });
    }).then(function (signed) {
      if (!signed || !signed.id) { say('Signing did not complete.'); return; }
      CONFIG.relays.forEach(function (url) { try { var ws = new WebSocket(url); ws.onopen = function () { try { ws.send(JSON.stringify(['EVENT', signed])); } catch (e) {} setTimeout(function () { try { ws.close(); } catch (e) {} }, 1500); }; } catch (e) {} });
      say('Request sent privately to the host. Thanks.');
    }).catch(function (e) {
      if (e && e.message === 'no-nip04') say('Your signer does not support encrypted DMs. Message @vveerrgg on Nostr to join.');
      else say('Request cancelled.');
    });
  }

  function applyRing(ev) {
    try {
      var data = JSON.parse(ev.content);
      if (data && Array.isArray(data.members)) { members = data.members.filter(function (m) { return m && m.url; }).slice(0, 32); if (data.name) ringName = String(data.name); }
    } catch (e) { return; }
    var me = norm(CONFIG.site); idx = -1;
    for (var i = 0; i < members.length; i++) { if (norm(members[i].url) === me) { idx = i; break; } }
    layout();
  }

  layout();
  buildSheet();
  var best = null;
  CONFIG.relays.forEach(function (url) {
    var ws; try { ws = new WebSocket(url); } catch (e) { return; }
    var sub = 'rw-' + Math.random().toString(36).slice(2, 9);
    ws.onopen = function () { try { ws.send(JSON.stringify(['REQ', sub, { kinds: [30078], authors: [CONFIG.host], '#d': [CONFIG.ringId], limit: 1 }])); } catch (e) {} };
    ws.onmessage = function (m) {
      var d; try { d = JSON.parse(m.data); } catch (e) { return; }
      if (!Array.isArray(d)) return;
      if (d[0] === 'EVENT' && d[1] === sub) { var ev = d[2]; if (ev && (!best || ev.created_at > best.created_at)) { best = ev; applyRing(ev); } }
      else if (d[0] === 'EOSE' && d[1] === sub) { try { ws.send(JSON.stringify(['CLOSE', sub])); } catch (e) {} }
    };
    ws.onerror = function () { try { ws.close(); } catch (e) {} };
  });
})();
