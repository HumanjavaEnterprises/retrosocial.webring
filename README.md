# retrosocial.webring

**A webring, reborn on Nostr.** A curated circle of sites that link to each other (prev / random /
next), in one HTML file. No backend, no database. The ring itself is a signed Nostr event the host
maintains; the widget that reads it is a single static file any member can host.

Part of **Retrosocial**, a small collection bringing back the personal pieces of the early web as
tiny, self-hosted, sovereign drop-ins. Sibling: [retrosocial.guestbook](https://github.com/HumanjavaEnterprises/retrosocial.guestbook).

**Live / landing:** https://humanjavaenterprises.github.io/retrosocial.webring/

## Why it's worth doing
Before feeds, you found good sites by following a ring from one to the next, each vouched for by the
last. Nostr makes that sovereign again: the ring is a signed list on open relays, and the widget is a
static file with no server behind it. A curated circle, minus the lock-in.

## The pieces (served from `docs/`, live on GitHub Pages)
- **`webring.js`** — the widget. Members embed it with a `<div>` + one `<script>` (below). Renders a
  bar (**&larr; prev &middot; random &middot; next &rarr;**) plus a "the ring" bottom sheet listing up
  to 32 members, each linking to their site and Nostr profile, with a "Request to join" button. Styles
  inject themselves; no dependencies.
- **`webring.html`** — a live demo of the widget.
- **`manage.html`** — the host tool. Edit the member list and sign/publish the ring event with the
  host key. Only the host's signature is read, so the ring stays curated.

## For members (add the widget)
Add two lines to your footer. No config: the widget finds its ring from your own domain.

```html
<div id="retrosocial-webring"></div>
<script src="https://humanjavaenterprises.github.io/retrosocial.webring/webring.js" defer></script>
```

A member is a Nostr identity (npub) that may carry a website and/or just a Nostr profile. Optional
overrides on the div: `data-site` (if the engine cannot infer your URL), `data-host` (hex) + `data-ring`
to pin a specific ring, `data-manage`, `data-relays`. Prefer no third-party script? Copy `docs/webring.js`
and host it yourself.

## For the host (run the ring)
1. Open `manage.html` signed in as the ring's Nostr key (e.g. NostrKey holding the host identity).
2. Edit the members JSON (`{ url, npub, name }` each) and **Sign & publish**.
3. Re-publish any time to add or remove members. Join requests arrive as encrypted DMs to the host.

## How it works
The ring is one host-signed addressable Nostr event (`kind 30078`, tagged `t=retrosocial-webring`),
carrying one `r` tag per member site URL and one `p` tag per member npub, with the structured member
list in the content. Because the URLs are `r` tags, the widget discovers *its own* ring by querying
relays for the ring that lists this site's domain, so there is no per-site config. It then renders
prev / random / next and a directory, fetching each member's `kind 0` profile for name and avatar. No
backend, and only the host's signed list is read.

## Security / safety
- **No backend, nothing to hack.** Static, read-only files.
- **Curated by design.** Only the host's signed ring event is read, so there is no open feed to spam.
- **Inert rendering.** Member names and URLs are written with `textContent`, never `innerHTML`.
- **Join is a private DM.** The "Request to join" button sends an encrypted NIP-04 DM to the host; it
  does not post anything public or write to a server.
- See [SECURITY.md](SECURITY.md) to report a vulnerability (privately).

## Bugs, features, and security
- Bug or idea? Open a [GitHub issue](https://github.com/HumanjavaEnterprises/retrosocial.webring/issues/new/choose).
- Security vulnerability? Report it **privately** (see [SECURITY.md](SECURITY.md)), not a public issue.

## License
MIT. Built by [Humanjava](https://humanjava.com).
