/* Retrosocial Webring — a Nostr-native curated webring in one script. MIT. https://humanjava.com
 *
 * A member is a Nostr identity (npub) that may carry a website and/or just their Nostr profile.
 * The ring is a single host-signed addressable Nostr event (kind 30078, d = ring id) tagged with
 * t:retrosocial-webring, one r-tag per member site URL (so a site can find its ring by its own
 * domain) and one p-tag per member npub, with the structured member list in the content.
 *
 * EMBED, config-less (the engine discovers its ring from this site's domain):
 *   <div id="retrosocial-webring"></div>
 *   <script src="https://humanjavaenterprises.github.io/retrosocial.webring/webring.js" defer></script>
 *
 * Optional overrides on the div: data-site, data-host (hex), data-ring (d-tag), data-manage, data-relays.
 * All member data is rendered INERT (textContent only). No backend, no dependencies.
 */
(function () {
  'use strict';

  var mount = document.getElementById('retrosocial-webring');
  if (!mount) return;

  var RING_TAG = 'retrosocial-webring';
  var CONFIG = {
    host: mount.getAttribute('data-host') || '',                       // optional: pin a specific ring host (hex)
    ringId: mount.getAttribute('data-ring') || RING_TAG,               // the ring event d-tag
    site: mount.getAttribute('data-site') || (location.origin || ''),  // this site's URL (for discovery + current-member)
    manage: mount.getAttribute('data-manage') || '',  // set from the ring's "manage" tag if the host declared one
    relays: (mount.getAttribute('data-relays') || 'wss://relay.damus.io,wss://nos.lol,wss://relay.primal.net').split(',').map(function (s) { return s.trim(); }).filter(Boolean)
  };

  // ---- bech32 (npub -> hex), for kind-0 profile lookups ----
  var B32 = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
  function npubToHex(npub) {
    try {
      npub = String(npub).toLowerCase(); var pos = npub.lastIndexOf('1'); if (pos < 0) return '';
      var data = npub.slice(pos + 1), words = [], i;
      for (i = 0; i < data.length; i++) { var v = B32.indexOf(data[i]); if (v < 0) return ''; words.push(v); }
      words = words.slice(0, words.length - 6);
      var acc = 0, bits = 0, bytes = [];
      for (i = 0; i < words.length; i++) { acc = (acc << 5) | words[i]; bits += 5; while (bits >= 8) { bits -= 8; bytes.push((acc >> bits) & 255); } }
      return bytes.map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
    } catch (e) { return ''; }
  }

  function norm(u) { return String(u || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/+$/, ''); }
  function a(href, text) { var x = document.createElement('a'); x.href = href; x.textContent = text; x.rel = 'noopener'; return x; }
  function profileUrl(npub) { return npub ? ('https://njump.me/' + encodeURIComponent(npub)) : null; }
  function targetOf(m) { return m.url || profileUrl(m.npub) || '#'; }

  function injectStyles() {
    if (document.getElementById('rsw-styles')) return;
    var css = ':root{--rsw-bg:#0b1220;--rsw-card:#111a2b;--rsw-line:#24314a;--rsw-text:#f8fafc;--rsw-mute:#94a3b8;--rsw-accent:#2dd4bf;--rsw-accent2:#5eead4;}'
      + '.rsw-bar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:center;font:13px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;background:var(--rsw-card);border:1px solid var(--rsw-line);border-radius:12px;padding:10px 14px;}'
      + '.rsw-bar .rsw-name{color:var(--rsw-mute);margin-right:4px;}'
      + '.rsw-bar a,.rsw-bar button{color:var(--rsw-accent);background:none;border:none;cursor:pointer;font:inherit;text-decoration:none;padding:2px 4px;}'
      + '.rsw-bar a:hover,.rsw-bar button:hover{text-decoration:underline;}'
      + '.rsw-bar .rsw-sep{color:var(--rsw-line);}'
      + '.rsw-sheet-bg{position:fixed;inset:0;background:rgba(0,0,0,0.6);opacity:0;pointer-events:none;transition:opacity .18s;z-index:9998;}'
      + '.rsw-sheet-bg.open{opacity:1;pointer-events:auto;}'
      + '.rsw-sheet{position:fixed;left:0;right:0;bottom:0;max-height:80vh;overflow:auto;z-index:9999;background:var(--rsw-bg);color:var(--rsw-text);border-top:1px solid var(--rsw-line);border-radius:16px 16px 0 0;transform:translateY(100%);transition:transform .22s;padding:18px 18px 28px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;}'
      + '.rsw-sheet.open{transform:translateY(0);}'
      + '.rsw-sheet h2{margin:4px 0 2px;font-size:18px;color:var(--rsw-text);}'
      + '.rsw-sheet .rsw-close{float:right;color:var(--rsw-mute);background:none;border:none;font-size:22px;cursor:pointer;line-height:1;}'
      + '.rsw-sheet .rsw-wrap{max-width:620px;margin:0 auto;}'
      + '.rsw-join-top{border:1px solid var(--rsw-line);border-radius:12px;padding:14px;margin:12px 0 20px;background:var(--rsw-card);}'
      + '.rsw-join-h{color:var(--rsw-text);font-weight:600;margin-bottom:2px;}'
      + '.rsw-dir-h{color:var(--rsw-mute);font-size:11px;letter-spacing:0.1em;text-transform:uppercase;font-family:ui-monospace,Menlo,monospace;margin:4px 0 2px;}'
      + '.rsw-manage{display:block;margin:20px 0 0;padding-top:14px;border-top:1px solid var(--rsw-line);color:var(--rsw-mute);font-size:12px;text-decoration:none;text-align:center;}'
      + '.rsw-manage:hover{color:var(--rsw-accent);text-decoration:underline;}'
      + '.rsw-member{display:flex;gap:12px;align-items:flex-start;border:1px solid var(--rsw-line);border-radius:10px;padding:10px 12px;margin:10px 0;}'
      + '.rsw-ava{width:38px;height:38px;border-radius:50%;flex:none;background:#1a2740;object-fit:cover;border:1px solid var(--rsw-line);}'
      + '.rsw-member .rsw-m-name{color:var(--rsw-text);font-weight:600;}'
      + '.rsw-member .rsw-m-links{font-size:13px;margin-top:3px;}'
      + '.rsw-member a{color:var(--rsw-accent);text-decoration:none;word-break:break-all;}'
      + '.rsw-member a:hover{text-decoration:underline;}'
      + '.rsw-member .rsw-g{color:#5a6b86;}'
      + '.rsw-join{border-top:1px solid var(--rsw-line);margin-top:16px;padding-top:16px;}'
      + '.rsw-join input{width:100%;box-sizing:border-box;background:#0c0d16;color:var(--rsw-text);border:1px solid var(--rsw-line);border-radius:8px;padding:9px;font:inherit;margin:8px 0;}'
      + '.rsw-join button.rsw-send{background:var(--rsw-accent);color:#06121a;border:none;border-radius:8px;padding:9px 16px;font:inherit;font-weight:600;cursor:pointer;}'
      + '.rsw-status{color:var(--rsw-mute);font-size:13px;}'
      + '@media(max-width:480px){.rsw-bar{font-size:12px;padding:9px 10px;gap:7px;}.rsw-sheet{padding:16px 14px 26px;}.rsw-sheet h2{font-size:17px;}}';
    var s = document.createElement('style'); s.id = 'rsw-styles'; s.textContent = css; document.head.appendChild(s);
  }
  injectStyles();

  var members = [];          // [{ npub, url?, name? }]
  var profiles = {};         // hexpubkey -> { name, picture }
  var ringName = 'Retrosocial Webring';
  var idx = -1;

  function memberName(m) {
    var hx = npubToHex(m.npub), p = hx && profiles[hx];
    return (p && (p.name || p.display_name)) || m.name || (m.url ? norm(m.url) : (m.npub ? (m.npub.slice(0, 10) + '…') : 'member'));
  }

  function layout() {
    mount.textContent = '';
    var bar = document.createElement('div'); bar.className = 'rsw-bar';
    var name = document.createElement('span'); name.className = 'rsw-name'; name.textContent = '◈ ' + ringName; bar.appendChild(name);
    if (members.length) {
      var prev = idx >= 0 ? members[(idx - 1 + members.length) % members.length] : members[members.length - 1];
      var next = idx >= 0 ? members[(idx + 1) % members.length] : members[0];
      bar.appendChild(a(targetOf(prev), '⟵ prev'));
      var s1 = document.createElement('span'); s1.className = 'rsw-sep'; s1.textContent = '·'; bar.appendChild(s1);
      var rnd = document.createElement('button'); rnd.textContent = '\u{1F500} random'; rnd.onclick = function () { var pool = members.filter(function (m, i) { return i !== idx; }); var t = pool[Math.floor(Math.random() * pool.length)] || members[0]; if (t) location.href = targetOf(t); }; bar.appendChild(rnd);
      var s2 = document.createElement('span'); s2.className = 'rsw-sep'; s2.textContent = '·'; bar.appendChild(s2);
      bar.appendChild(a(targetOf(next), 'next ⟶'));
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
    var sub = document.createElement('p'); sub.className = 'rsw-status'; sub.textContent = members.length + (members.length === 1 ? ' member in the ring.' : ' members in the ring. A curated circle.'); wrap.appendChild(sub);
    // PRIMARY CTA: request to join (top)
    var join = document.createElement('div'); join.className = 'rsw-join rsw-join-top';
    var jh = document.createElement('div'); jh.className = 'rsw-join-h'; jh.textContent = 'Request to join'; join.appendChild(jh);
    var jp = document.createElement('p'); jp.className = 'rsw-status'; jp.textContent = 'Sign in with your Nostr key and send a private request to the ring host. Add your site, or just your profile. If it is a fit, you get added.'; join.appendChild(jp);
    var input = document.createElement('input'); input.type = 'text'; input.placeholder = 'https://your-site.com  (optional)'; join.appendChild(input);
    var sendRow = document.createElement('div');
    var send = document.createElement('button'); send.className = 'rsw-send'; send.textContent = 'Send join request →';
    statusEl = document.createElement('span'); statusEl.className = 'rsw-status'; statusEl.style.marginLeft = '10px';
    send.onclick = function () { requestJoin(input.value); };
    sendRow.appendChild(send); sendRow.appendChild(statusEl); join.appendChild(sendRow);
    wrap.appendChild(join);

    // the directory
    if (members.length) { var dh = document.createElement('p'); dh.className = 'rsw-dir-h'; dh.textContent = 'In the ring'; wrap.appendChild(dh); }
    members.forEach(function (m) {
      var hx = npubToHex(m.npub), p = hx && profiles[hx];
      var row = document.createElement('div'); row.className = 'rsw-member';
      var ava = document.createElement('img'); ava.className = 'rsw-ava'; ava.alt = ''; ava.loading = 'lazy';
      if (p && p.picture && /^https:\/\//.test(p.picture)) ava.src = p.picture; else ava.style.visibility = 'hidden';
      row.appendChild(ava);
      var body = document.createElement('div');
      var nm = document.createElement('div'); nm.className = 'rsw-m-name'; nm.textContent = memberName(m); body.appendChild(nm);
      var links = document.createElement('div'); links.className = 'rsw-m-links';
      if (m.url) { links.appendChild(a(m.url, norm(m.url))); }
      var pu = profileUrl(m.npub);
      if (pu) { if (m.url) { var g = document.createElement('span'); g.className = 'rsw-g'; g.textContent = '  ·  '; links.appendChild(g); } links.appendChild(a(pu, 'Nostr profile')); }
      body.appendChild(links); row.appendChild(body);
      wrap.appendChild(row);
    });

    // host: demoted to the bottom
    if (CONFIG.manage) { var mg = document.createElement('a'); mg.className = 'rsw-manage'; mg.href = CONFIG.manage; mg.target = '_blank'; mg.rel = 'noopener'; mg.textContent = 'Run this ring? Manage it →'; wrap.appendChild(mg); }

    sheet.appendChild(wrap);
  }
  function openSheet() { renderSheet(); bg.classList.add('open'); sheet.classList.add('open'); }
  function closeSheet() { bg.classList.remove('open'); sheet.classList.remove('open'); }
  function say(t) { if (statusEl) statusEl.textContent = t; }

  function requestJoin(siteUrl) {
    siteUrl = String(siteUrl || '').trim();
    if (siteUrl && !/^https?:\/\//i.test(siteUrl)) { say('Site URL must start with https:// (or leave it blank to join with just your profile).'); return; }
    if (!window.nostr || typeof window.nostr.signEvent !== 'function') { say('Need a Nostr signer (e.g. NostrKey).'); return; }
    say('Waiting for your signer…');
    Promise.resolve(window.nostr.getPublicKey()).then(function (pk) {
      var body = 'Retrosocial webring join request\nsite: ' + (siteUrl || '(profile only)') + '\nnpub(hex): ' + pk;
      if (!(window.nostr.nip04 && window.nostr.nip04.encrypt)) throw new Error('no-nip04');
      var host = ringHost || CONFIG.host;
      if (!host) { say('No ring host known yet; try again once the ring loads.'); return; }
      return Promise.resolve(window.nostr.nip04.encrypt(host, body)).then(function (ciphertext) {
        return window.nostr.signEvent({ kind: 4, created_at: Math.floor(Date.now() / 1000), tags: [['p', host], ['t', 'retrosocial-webring-join']], content: ciphertext });
      });
    }).then(function (signed) {
      if (!signed || !signed.id) { say('Signing did not complete.'); return; }
      CONFIG.relays.forEach(function (url) { try { var ws = new WebSocket(url); ws.onopen = function () { try { ws.send(JSON.stringify(['EVENT', signed])); } catch (e) {} setTimeout(function () { try { ws.close(); } catch (e) {} }, 1500); }; } catch (e) {} });
      say('Request sent privately to the host. Thanks.');
    }).catch(function (e) {
      if (e && e.message === 'no-nip04') say('Your signer does not support encrypted DMs. Message the host on Nostr to join.');
      else say('Request cancelled.');
    });
  }

  // ---- fetch member kind-0 profiles (names + avatars) ----
  function loadProfiles() {
    var authors = members.map(function (m) { return npubToHex(m.npub); }).filter(Boolean);
    if (!authors.length) return;
    CONFIG.relays.forEach(function (url) {
      var ws; try { ws = new WebSocket(url); } catch (e) { return; }
      var sub = 'pf-' + Math.random().toString(36).slice(2, 9);
      ws.onopen = function () { try { ws.send(JSON.stringify(['REQ', sub, { kinds: [0], authors: authors }])); } catch (e) {} };
      ws.onmessage = function (m) {
        var d; try { d = JSON.parse(m.data); } catch (e) { return; }
        if (!Array.isArray(d)) return;
        if (d[0] === 'EVENT' && d[1] === sub) { var ev = d[2]; if (ev && ev.pubkey) { try { var meta = JSON.parse(ev.content); var cur = profiles[ev.pubkey]; if (!cur || (ev.created_at || 0) > (cur._at || 0)) { meta._at = ev.created_at || 0; profiles[ev.pubkey] = meta; } } catch (e) {} } }
        else if (d[0] === 'EOSE' && d[1] === sub) { try { ws.send(JSON.stringify(['CLOSE', sub])); } catch (e) {} setTimeout(function () { try { ws.close(); } catch (e) {} }, 300); if (sheet && sheet.classList.contains('open')) renderSheet(); layout(); }
      };
      ws.onerror = function () { try { ws.close(); } catch (e) {} };
    });
  }

  // ---- read the ring event ----
  var ringHost = '';
  function applyRing(ev) {
    ringHost = ev.pubkey || ringHost;
    try {
      var data = JSON.parse(ev.content);
      if (data && Array.isArray(data.members)) { members = data.members.filter(function (m) { return m && m.npub; }).slice(0, 32); }
      if (data && data.name) ringName = String(data.name);
    } catch (e) { return; }
    // ring name, and the host's manage-panel URL, come from tags
    (ev.tags || []).forEach(function (t) {
      if (t[0] === 'title' && t[1]) ringName = String(t[1]);
      if (t[0] === 'manage' && t[1] && !mount.getAttribute('data-manage')) CONFIG.manage = String(t[1]);
    });
    var me = norm(CONFIG.site); idx = -1;
    for (var i = 0; i < members.length; i++) { if (members[i].url && norm(members[i].url) === me) { idx = i; break; } }
    layout();
    loadProfiles();
  }

  // Build the discovery filter: pinned ring (data-host+data-ring) or discover by this site's URL.
  function ringFilter() {
    if (CONFIG.host) return { kinds: [30078], authors: [CONFIG.host], '#d': [CONFIG.ringId], limit: 1 };
    var host = norm(CONFIG.site);
    if (!host) return null;
    var urls = ['https://' + host, 'https://' + host + '/', 'https://www.' + host, 'http://' + host];
    return { kinds: [30078], '#t': [RING_TAG], '#r': urls, limit: 5 };
  }

  layout();
  buildSheet();
  var filter = ringFilter();
  if (filter) {
    var best = null;
    CONFIG.relays.forEach(function (url) {
      var ws; try { ws = new WebSocket(url); } catch (e) { return; }
      var sub = 'rw-' + Math.random().toString(36).slice(2, 9);
      ws.onopen = function () { try { ws.send(JSON.stringify(['REQ', sub, filter])); } catch (e) {} };
      ws.onmessage = function (m) {
        var d; try { d = JSON.parse(m.data); } catch (e) { return; }
        if (!Array.isArray(d)) return;
        if (d[0] === 'EVENT' && d[1] === sub) { var ev = d[2]; if (ev && (!best || ev.created_at > best.created_at)) { best = ev; applyRing(ev); } }
        else if (d[0] === 'EOSE' && d[1] === sub) { try { ws.send(JSON.stringify(['CLOSE', sub])); } catch (e) {} }
      };
      ws.onerror = function () { try { ws.close(); } catch (e) {} };
    });
  }
})();
